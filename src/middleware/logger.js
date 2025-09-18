const LOG_API_URL = 'http://20.244.56.144/evaluation-service/logs';

async function Log(stack, level, packageName, message) {
  try {
    const logData = {
      stack: stack.toLowerCase(),
      level: level.toLowerCase(),
      package: packageName.toLowerCase(),
      message: message
    };

    const response = await fetch(LOG_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(logData)
    });

    if (!response.ok) {
      console.error(`Logging API failed: ${response.status} ${response.statusText}`);
    }
  } catch (error) {
    console.error('Failed to send log to API:', error.message);
  }
}

class Logger {
  async info(message, context = {}) {
    await Log('backend', 'info', 'controller', message);
  }

  async warn(message, context = {}) {
    await Log('backend', 'warn', 'controller', message);
  }

  async error(message, context = {}) {
    await Log('backend', 'error', 'controller', message);
  }

  async debug(message, context = {}) {
    await Log('backend', 'debug', 'controller', message);
  }

  async fatal(message, context = {}) {
    await Log('backend', 'fatal', 'controller', message);
  }
}

const logger = new Logger();

const requestLogger = async (req, res, next) => {
  const startTime = Date.now();
  
  await Log('backend', 'info', 'controller', `${req.method} ${req.url} - Request received`);

  const originalEnd = res.end;
  res.end = async function(chunk, encoding) {
    const duration = Date.now() - startTime;
    
    await Log('backend', 'info', 'controller', `${req.method} ${req.url} - ${res.statusCode} (${duration}ms)`);

    originalEnd.call(this, chunk, encoding);
  };

  next();
};

const errorLogger = async (err, req, res, next) => {
  await Log('backend', 'error', 'controller', `${req.method} ${req.url} - Error: ${err.message}`);
  next(err);
};

export { logger, requestLogger, errorLogger };