import prisma from '../config/database.js';
import { logger } from '../middleware/logger.js';



function getClientIP(req) {
  return req.headers['x-forwarded-for'] || 
         req.headers['x-real-ip'] || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
         req.ip;
}

const getUrlStatistics = async (req, res) => {
  try {
    const { shortcode } = req.params;

    if (!shortcode) {
      return res.status(400).json({
        error: 'Shortcode is required'
      });
    }

    const shortUrl = await prisma.shortUrl.findUnique({
      where: { shortcode },
      include: {
        clicks: {
          orderBy: {
            timestamp: 'desc'
          }
        }
      }
    });

    if (!shortUrl) {
      return res.status(404).json({
        error: 'Short URL not found'
      });
    }

    const totalClicks = shortUrl.clicks.length;
    
    const clicksByDate = shortUrl.clicks.reduce((acc, click) => {
      const date = click.timestamp.toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {});

    const clicksByReferrer = shortUrl.clicks.reduce((acc, click) => {
      const referrer = click.referrer || 'Direct';
      acc[referrer] = (acc[referrer] || 0) + 1;
      return acc;
    }, {});

    const clicksByGeo = shortUrl.clicks.reduce((acc, click) => {
      const geo = click.geo || 'Unknown';
      acc[geo] = (acc[geo] || 0) + 1;
      return acc;
    }, {});

    const detailedClicks = shortUrl.clicks.map(click => ({
      timestamp: click.timestamp.toISOString(),
      referrer: click.referrer || 'Direct',
      geo: click.geo || 'Unknown',
      ip: click.ip ? click.ip.replace(/\d+$/, 'xxx') : 'Unknown' // Anonymize IP for privacy
    }));

    const isExpired = new Date() > shortUrl.expiry;

    const statistics = {
      shortcode: shortUrl.shortcode,
      originalUrl: shortUrl.url,
      createdAt: shortUrl.createdAt.toISOString(),
      expiryDate: shortUrl.expiry.toISOString(),
      isExpired: isExpired,
      analytics: {
        totalClicks: totalClicks,
        clicksByDate: clicksByDate,
        clicksByReferrer: clicksByReferrer,
        clicksByGeo: clicksByGeo
      },
      detailedClicks: detailedClicks,
      summary: {
        mostActiveDay: Object.keys(clicksByDate).reduce((a, b) => clicksByDate[a] > clicksByDate[b] ? a : b, null),
        topReferrer: Object.keys(clicksByReferrer).reduce((a, b) => clicksByReferrer[a] > clicksByReferrer[b] ? a : b, null),
        topLocation: Object.keys(clicksByGeo).reduce((a, b) => clicksByGeo[a] > clicksByGeo[b] ? a : b, null)
      }
    };


    res.status(200).json(statistics);

  } catch (error) {
    res.status(500).json({
      error: 'Internal server error'
    });
  }
};


export { getUrlStatistics };
