import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifySensible from '@fastify/sensible';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import { bucketRoutes } from './routes/buckets';
import { objectRoutes } from './routes/objects';
import { S3Service } from './services/s3Service';

export const buildServer = async () => {
  const fastify = Fastify({
    logger: true,
  });

  await fastify.register(fastifySensible);
  await fastify.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Local S3 API',
        description:
          'Local S3-compatible service API documentation with interactive testing',
        version: '1.0.0',
      },
      servers: [
        {
          url: 'http://localhost:3000',
          description: 'Local development server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
          },
        },
      },
    },
  });

  await fastify.register(fastifySwaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'full',
      deepLinking: false,
    },
    uiHooks: {
      onRequest: function (request, reply, next) {
        next();
      },
      preHandler: function (request, reply, next) {
        next();
      },
    },
    staticCSP: true,
    transformStaticCSP: (header) => header,
    transformSpecification: (swaggerObject, request, reply) => {
      return swaggerObject;
    },
    transformSpecificationClone: true,
  });

  const s3Service = new S3Service();

  // Add content type parsers for binary data
  fastify.addContentTypeParser('image/png', function (request, payload, done) {
    done(null, payload);
  });

  fastify.addContentTypeParser('image/jpeg', function (request, payload, done) {
    done(null, payload);
  });

  fastify.addContentTypeParser('image/jpg', function (request, payload, done) {
    done(null, payload);
  });

  fastify.addContentTypeParser('image/gif', function (request, payload, done) {
    done(null, payload);
  });

  fastify.addContentTypeParser(
    'application/octet-stream',
    function (request, payload, done) {
      done(null, payload);
    },
  );

  // Default parser for unknown types
  fastify.addContentTypeParser('*', function (request, payload, done) {
    done(null, payload);
  });

  fastify.register(cors);
  fastify.register(multipart, {
    attachFieldsToBody: true,
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB limit
    },
  });

  fastify.register(bucketRoutes, { prefix: '/', s3Service });
  fastify.register(objectRoutes, { prefix: '/', s3Service });

  return fastify;
};
