# URL Shortener Microservice - Testing Guide

This guide provides comprehensive instructions for testing and using the URL Shortener Microservice.

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL database
- Environment variables configured

## Setup Instructions

### 1. Environment Configuration

Create a `.env` file in the root directory:

```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/url_shortener?schema=public"

# Server Configuration
PORT=3000
NODE_ENV=development

# URL Shortener Configuration
BASE_URL=http://localhost:3000
DEFAULT_VALIDITY_MINUTES=30

# Logging Configuration
LOG_LEVEL=info
```

### 2. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate
```

### 3. Start the Server

```bash
# Development mode (with file watching)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### 1. Create Short URL

**Endpoint:** `POST /shorturls`

**Request Body:**
```json
{
  "url": "https://www.example.com/very/long/path/to/some/resource",
  "validity": 30,
  "shortcode": "custom123"
}
```

**Parameters:**
- `url` (required): The original URL to shorten
- `validity` (optional): Validity period in minutes (default: 30)
- `shortcode` (optional): Custom shortcode (3-10 alphanumeric characters)

**Response (201):**
```json
{
  "shortLink": "http://localhost:3000/custom123",
  "expiry": "2025-01-01T00:30:00.000Z"
}
```

**Example using curl:**
```bash
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.example.com/very/long/path",
    "validity": 60,
    "shortcode": "test123"
  }'
```

### 2. Redirect to Original URL

**Endpoint:** `GET /:shortcode`

**Example:**
```bash
# This will redirect to the original URL
curl -L http://localhost:3000/test123
```

**Response:** HTTP 302 redirect to the original URL

### 3. Get URL Statistics

**Endpoint:** `GET /shorturls/:shortcode`

**Example:**
```bash
curl http://localhost:3000/shorturls/test123
```

**Response (200):**
```json
{
  "shortcode": "test123",
  "originalUrl": "https://www.example.com/very/long/path",
  "createdAt": "2025-01-01T00:00:00.000Z",
  "expiryDate": "2025-01-01T01:00:00.000Z",
  "isExpired": false,
  "analytics": {
    "totalClicks": 5,
    "clicksByDate": {
      "2025-01-01": 3,
      "2025-01-02": 2
    },
    "clicksByReferrer": {
      "google.com": 2,
      "Direct": 3
    },
    "clicksByGeo": {
      "Local": 4,
      "Unknown": 1
    }
  },
  "detailedClicks": [
    {
      "timestamp": "2025-01-01T12:00:00.000Z",
      "referrer": "google.com",
      "geo": "Local",
      "ip": "127.0.0.xxx"
    }
  ],
  "summary": {
    "mostActiveDay": "2025-01-01",
    "topReferrer": "Direct",
    "topLocation": "Local"
  }
}
```

## Testing Scenarios

### Test Case 1: Basic URL Shortening

```bash
# 1. Create a short URL
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.google.com"
  }'

# Expected: 201 status with shortLink and expiry
```

### Test Case 2: Custom Shortcode

```bash
# 1. Create URL with custom shortcode
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.github.com",
    "shortcode": "github"
  }'

# 2. Try to create another URL with same shortcode (should fail)
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.stackoverflow.com",
    "shortcode": "github"
  }'

# Expected: 409 status (shortcode already exists)
```

### Test Case 3: URL Validation

```bash
# 1. Try with invalid URL
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "not-a-valid-url"
  }'

# Expected: 400 status (invalid URL format)

# 2. Try without URL
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{}'

# Expected: 400 status (URL is required)
```

### Test Case 4: Shortcode Validation

```bash
# 1. Try with invalid shortcode (too short)
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.example.com",
    "shortcode": "ab"
  }'

# Expected: 400 status (invalid shortcode format)

# 2. Try with invalid characters
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.example.com",
    "shortcode": "test@123"
  }'

# Expected: 400 status (invalid shortcode format)
```

### Test Case 5: Redirection and Click Tracking

```bash
# 1. Create a short URL
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.example.com",
    "shortcode": "track123"
  }'

# 2. Access the short URL multiple times
curl -L http://localhost:3000/track123
curl -L http://localhost:3000/track123
curl -L http://localhost:3000/track123

# 3. Check statistics
curl http://localhost:3000/shorturls/track123

# Expected: Statistics showing 3 clicks
```

### Test Case 6: URL Expiry

```bash
# 1. Create URL with 1 minute validity
curl -X POST http://localhost:3000/shorturls \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.example.com",
    "validity": 1,
    "shortcode": "expire123"
  }'

# 2. Wait for 1+ minutes, then try to access
curl -L http://localhost:3000/expire123

# Expected: 410 status (URL has expired)
```

### Test Case 7: Non-existent Shortcode

```bash
# Try to access non-existent shortcode
curl http://localhost:3000/nonexistent

# Expected: 404 status (Short URL not found)

# Try to get stats for non-existent shortcode
curl http://localhost:3000/shorturls/nonexistent

# Expected: 404 status (Short URL not found)
```

## Error Response Examples

### 400 Bad Request
```json
{
  "error": "URL is required"
}
```

### 404 Not Found
```json
{
  "error": "Short URL not found"
}
```

### 409 Conflict
```json
{
  "error": "Shortcode already exists"
}
```

### 410 Gone
```json
{
  "error": "Short URL has expired"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error"
}
```

## Browser Testing

You can also test using a web browser:

1. **Create Short URL** - Use a tool like Postman or curl to create a short URL
2. **Test Redirection** - Open `http://localhost:3000/yourshortcode` in browser
3. **View Statistics** - Open `http://localhost:3000/shorturls/yourshortcode` in browser

## Automated Testing Script

Create a simple test script `test.sh`:

```bash
#!/bin/bash

BASE_URL="http://localhost:3000"

echo "🧪 Testing URL Shortener Microservice"
echo "======================================"

# Test 1: Create short URL
echo "1. Creating short URL..."
RESPONSE=$(curl -s -X POST $BASE_URL/shorturls \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.example.com","shortcode":"test123"}')

echo "Response: $RESPONSE"
echo ""

# Test 2: Get statistics
echo "2. Getting statistics..."
curl -s $BASE_URL/shorturls/test123 | jq '.'
echo ""

# Test 3: Test redirect
echo "3. Testing redirect..."
curl -I $BASE_URL/test123
echo ""

echo "✅ Testing completed!"
```

Make it executable and run:
```bash
chmod +x test.sh
./test.sh
```

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Check DATABASE_URL in .env file
   - Ensure PostgreSQL is running
   - Verify database exists

2. **Port Already in Use**
   - Change PORT in .env file
   - Kill existing process on port 3000

3. **Logging API Failures**
   - Check network connectivity to `20.244.56.144`
   - Verify the logging service is available

### Logs and Debugging

The application uses external API logging. Check console output for:
- Server startup messages
- Database connection status
- Logging API failures

## Performance Testing

For load testing, you can use tools like:

```bash
# Using Apache Bench
ab -n 1000 -c 10 http://localhost:3000/shorturls

# Using curl in a loop
for i in {1..100}; do
  curl -X POST http://localhost:3000/shorturls \
    -H "Content-Type: application/json" \
    -d "{\"url\":\"https://example.com/$i\"}" &
done
```

## Production Deployment Notes

When deploying to production:

1. Update `BASE_URL` in environment variables
2. Use production PostgreSQL database
3. Set `NODE_ENV=production`
4. Configure proper HTTPS
5. Set up monitoring for the logging API
6. Consider rate limiting for API endpoints

---

This testing guide covers all the main functionality of the URL Shortener Microservice. Follow the test cases to verify that all features work correctly.
