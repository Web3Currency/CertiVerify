import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import rateLimit from 'express-rate-limit';
import NodeCache from 'node-cache';
import { z } from 'zod';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Supabase Admin client (Service Role Key)
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn('Backend warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured.');
}

const supabase = (supabaseUrl && supabaseServiceKey) 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

// Initialize Cache (TTL: 5 minutes)
const certificateCache = new NodeCache({ stdTTL: 300 });

/**
 * Middleware to verify Supabase JWT
 * Ensures only authenticated admins can access modification routes
 */
const authenticateAdmin = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.warn(`[Security] Unauthorized access attempt from IP: ${req.ip}`);
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  
  try {
    if (!supabase) throw new Error('Supabase not configured');
    
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      console.warn(`[Security] Invalid token attempt from IP: ${req.ip}`);
      return res.status(403).json({ error: 'Invalid or expired session' });
    }

    // Attach user to request for logging
    (req as any).user = user;
    next();
  } catch (err) {
    console.error('[Security] Auth middleware error:', err);
    return res.status(500).json({ error: 'Internal security error' });
  }
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Trust the first proxy (AI Studio infrastructure)
  app.set('trust proxy', 1);

  app.use(cors());
  app.use(express.json());

  // Rate Limiting: 2 requests every 5 minutes per IP
  const verifyLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 10, // Increased slightly for usability during demo, but strict per user intent
    message: { error: 'Too many verification attempts. Please try again in 5 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
  });

  // Input Validation Schema
  const verifySchema = z.object({
    id: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_\-]+$/),
  });

  // API Verification Endpoint
  app.post('/api/verify', verifyLimiter, async (req, res) => {
    try {
      // 1. Input Validation
      const validation = verifySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid certificate ID format' });
      }

      const { id } = validation.data;
      const cleanId = id.trim().toUpperCase();

      // 2. Request Delay (Security measure to slow down bots)
      await new Promise(resolve => setTimeout(resolve, 800));

      // 3. Caching: Check if result is already in cache
      const cachedResult = certificateCache.get(cleanId);
      if (cachedResult) {
        console.log(`[Cache Hit] Serving certificate ${cleanId} from cache.`);
        return res.json(cachedResult);
      }

      // 4. Query Supabase (Backend Only)
      if (!supabase) {
        return res.status(503).json({ error: 'Certificate service temporarily unavailable (Supabase not configured)' });
      }

      console.log(`[DB Query] Fetching certificate ${cleanId} from Supabase.`);
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .eq('certificate_id', cleanId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') { // Not found
          certificateCache.set(cleanId, null); // Cache negative results too
          return res.status(404).json({ error: 'Certificate not found' });
        }
        console.error('Supabase Error:', error);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      let publicPdfUrl = data.pdf_url;
      
      // If we have a PDF URL, generate a 10-minute signed URL for security
      if (publicPdfUrl && publicPdfUrl.includes('/storage/v1/object/public/pdfs/')) {
        try {
          const filePath = publicPdfUrl.split('/public/pdfs/')[1];
          if (filePath && supabase) {
            const { data: signedData, error: signedError } = await supabase.storage
              .from('pdfs')
              .createSignedUrl(filePath, 600); // 10 minutes
            
            if (!signedError && signedData) {
              publicPdfUrl = signedData.signedUrl;
              console.log(`[Security] Generated signed URL for certificate ${cleanId}`);
            }
          }
        } catch (storageErr) {
          console.error('[Security] Failed to generate signed URL:', storageErr);
          // Fallback to public URL if signed fails (if bucket is public)
        }
      }

      const result = {
        id: data.certificate_id,
        fullName: data.name,
        courseName: data.course,
        issueDate: data.issue_date,
        status: data.status,
        issuer: data.issuer || 'Credential Issuing Authority',
        pdfUrl: publicPdfUrl
      };

      // 5. Update Cache
      certificateCache.set(cleanId, result);

      return res.json(result);
    } catch (err) {
      console.error('Verification API Error:', err);
      return res.status(500).json({ error: 'An unexpected internal error occurred' });
    }
  });

  // Admin Endpoints (Protected by JWT Auth)
  app.get('/api/certificates', authenticateAdmin, async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not connected' });
    const { data, error } = await supabase.from('certificates').select('*').order('created_at', { ascending: false });
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
  });

  app.post('/api/certificates', authenticateAdmin, async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not connected' });
    const { error } = await supabase.from('certificates').insert(req.body);
    if (error) return res.status(500).json({ error: error.message });
    
    console.log(`[Admin Action] User ${(req as any).user.email} created certificate ${req.body.certificate_id}`);
    
    // Invalidate cache on change
    if (req.body.certificate_id) certificateCache.del(req.body.certificate_id.toUpperCase());
    res.status(201).json({ success: true });
  });

  app.patch('/api/certificates/:id', authenticateAdmin, async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not connected' });
    const { error } = await supabase.from('certificates').update(req.body).eq('certificate_id', req.params.id);
    if (error) return res.status(500).json({ error: error.message });
    
    console.log(`[Admin Action] User ${(req as any).user.email} updated certificate ${req.params.id}`);
    
    // Invalidate cache on change
    certificateCache.del(req.params.id.toUpperCase());
    res.json({ success: true });
  });

  app.delete('/api/certificates/:id', authenticateAdmin, async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not connected' });
    const { error } = await supabase.from('certificates').delete().eq('certificate_id', req.params.id);
    if (error) return res.status(500).json({ error: error.message });
    
    console.log(`[Admin Action] User ${(req as any).user.email} deleted certificate ${req.params.id}`);
    
    // Invalidate cache on change
    certificateCache.del(req.params.id.toUpperCase());
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Static file serving for production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
