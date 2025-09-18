import prisma from '../config/database.js';
import { logger } from '../middleware/logger.js';

function generateShortcode(length = 6) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function isValidShortcode(shortcode) {
  if (!shortcode || typeof shortcode !== 'string') return false;
  const regex = /^[a-zA-Z0-9]{3,10}$/;
  return regex.test(shortcode);
}

function getClientIP(req) {
  return req.headers['x-forwarded-for'] || 
         req.headers['x-real-ip'] || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
         req.ip;
}

function getGeoLocation(ip) {
  if (!ip || ip === '::1' || ip === '127.0.0.1') {
    return 'Local';
  }
  return 'Unknown';
}

const createShortUrl = async (req, res) => {
  try {
    const { url, validity, shortcode } = req.body;

    if (!url) {
      return res.status(400).json({
        error: 'URL is required'
      });
    }

    if (!isValidUrl(url)) {
      return res.status(400).json({
        error: 'Invalid URL format'
      });
    }

    const validityMinutes = validity || parseInt(process.env.DEFAULT_VALIDITY_MINUTES) || 30;
    const expiryDate = new Date(Date.now() + validityMinutes * 60 * 1000);

    let finalShortcode = shortcode;

    if (shortcode) {
      if (!isValidShortcode(shortcode)) {
        return res.status(400).json({
          error: 'Invalid shortcode format'
        });
      }

      const existingShortcode = await prisma.shortUrl.findUnique({
        where: { shortcode }
      });

      if (existingShortcode) {
        return res.status(409).json({
          error: 'Shortcode already exists'
        });
      }
    } else {
      let attempts = 0;
      const maxAttempts = 10;
      
      while (attempts < maxAttempts) {
        const generatedCode = generateShortcode();
        const existing = await prisma.shortUrl.findUnique({
          where: { shortcode: generatedCode }
        });
        
        if (!existing) {
          finalShortcode = generatedCode;
          break;
        }
        attempts++;
      }

      if (!finalShortcode) {
        return res.status(500).json({
          error: 'Could not generate unique shortcode'
        });
      }
    }

    const shortUrl = await prisma.shortUrl.create({
      data: {
        shortcode: finalShortcode,
        url: url,
        expiry: expiryDate
      }
    });

    const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    const shortLink = `${baseUrl}/${finalShortcode}`;


    res.status(201).json({
      shortLink,
      expiry: expiryDate.toISOString()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Internal server error'
    });
  }
};

const redirectToUrl = async (req, res) => {
  try {
    const { shortcode } = req.params;

    if (!shortcode) {
      return res.status(400).json({
        error: 'Shortcode is required'
      });
    }

    const shortUrl = await prisma.shortUrl.findUnique({
      where: { shortcode }
    });

    if (!shortUrl) {
      return res.status(404).json({
        error: 'Short URL not found'
      });
    }

    if (new Date() > shortUrl.expiry) {
      return res.status(410).json({
        error: 'Short URL has expired'
      });
    }

    const clientIP = getClientIP(req);
    const referrer = req.get('Referer') || null;
    const geoLocation = getGeoLocation(clientIP);

    await prisma.click.create({
      data: {
        shortUrlId: shortUrl.id,
        referrer: referrer,
        ip: clientIP,
        geo: geoLocation
      }
    });


    res.redirect(302, shortUrl.url);

  } catch (error) {
    res.status(500).json({
      error: 'Internal server error'
    });
  }
};

export { createShortUrl, redirectToUrl };
