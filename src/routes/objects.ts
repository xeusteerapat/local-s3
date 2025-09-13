import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { S3Service } from '../services/s3Service';

interface ObjectParams {
  bucket: string;
  '*': string;
}

interface ListObjectsQuery {
  prefix?: string;
  'max-keys'?: string;
}

export async function objectRoutes(
  fastify: FastifyInstance,
  options: { s3Service: S3Service },
) {
  const { s3Service } = options;

  fastify.get('/:bucket', {
    schema: {
      tags: ['objects'],
      summary: 'List objects in a bucket',
      description: 'Returns a list of objects in the specified bucket',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket',
          },
        },
        required: ['bucket'],
      },
      querystring: {
        type: 'object',
        properties: {
          prefix: {
            type: 'string',
            description: 'Prefix to filter objects',
          },
          'max-keys': {
            type: 'string',
            description: 'Maximum number of keys to return',
          },
        },
      },
      response: {
        200: {
          description: 'Successful response',
          type: 'string',
          content: {
            'application/xml': {
              schema: { type: 'string' },
            },
          },
        },
        404: {
          description: 'Bucket not found',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        500: {
          description: 'Internal server error',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{
        Params: { bucket: string };
        Querystring: ListObjectsQuery;
      }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        const { prefix, 'max-keys': maxKeysStr } = request.query;
        const maxKeys = maxKeysStr ? parseInt(maxKeysStr) : 1000;

        const result = await s3Service.listObjects(bucket, prefix, maxKeys);

        const xmlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>${result.Name}</Name>
  <Prefix>${result.Prefix || ''}</Prefix>
  <MaxKeys>${result.MaxKeys}</MaxKeys>
  <KeyCount>${result.KeyCount}</KeyCount>
  <IsTruncated>${result.IsTruncated}</IsTruncated>
  <Contents>
    ${result.Contents.map(
      (obj) => `
    <Object>
      <Key>${obj.Key}</Key>
      <LastModified>${obj.LastModified.toISOString()}</LastModified>
      <ETag>${obj.ETag}</ETag>
      <Size>${obj.Size}</Size>
      <StorageClass>${obj.StorageClass}</StorageClass>
    </Object>
    `,
    ).join('')}
  </Contents>
</ListBucketResult>`;

        reply.type('application/xml').send(xmlResponse);
      } catch (error: any) {
        if (error.message === 'NoSuchBucket') {
          reply.code(404).send({ error: 'NoSuchBucket' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });

  fastify.put('/:bucket/*', {
    schema: {
      tags: ['objects'],
      summary: 'Upload an object',
      description: 'Uploads an object to the specified bucket',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket',
          },
        },
        required: ['bucket'],
      },

      response: {
        200: {
          description: 'Object uploaded successfully',
          type: 'object',
          properties: {
            message: { type: 'string' },
          },
          headers: {
            ETag: {
              type: 'string',
              description: 'Entity tag for the uploaded object',
            },
          },
        },
        404: {
          description: 'Bucket not found',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        500: {
          description: 'Internal server error',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: ObjectParams }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        const key = request.params['*'];

        let buffer: Buffer = Buffer.alloc(0);
        let contentType =
          request.headers['content-type'] || 'application/octet-stream';

        // Handle multipart file upload
        if (contentType.includes('multipart/form-data')) {
          try {
            const file = await request.file();
            if (!file) {
              return reply.code(400).send({ error: 'No file provided' });
            }

            const chunks = [];
            for await (const chunk of file.file) {
              chunks.push(chunk);
            }
            buffer = Buffer.concat(chunks);
            contentType = file.mimetype || contentType;
          } catch (error) {
            // If file() fails, try to parse as raw binary
            const body = await request.body;
            if (Buffer.isBuffer(body)) {
              buffer = body;
            } else if (typeof body === 'string') {
              buffer = Buffer.from(body);
            } else {
              buffer = Buffer.from(JSON.stringify(body));
            }
          }
        }
        // Handle raw binary data
        else {
          // For binary data, we need to read the raw stream
          const chunks = [];
          for await (const chunk of request.raw) {
            chunks.push(chunk);
          }
          buffer = Buffer.concat(chunks);
        }

        const result = await s3Service.putObject({
          bucket,
          key,
          body: buffer,
          contentType,
        });

        reply
          .header('ETag', result.ETag)
          .header('Content-Type', 'application/json')
          .code(200)
          .send({ message: 'Object uploaded successfully' });
      } catch (error: any) {
        if (error.message === 'NoSuchBucket') {
          reply.code(404).send({ error: 'NoSuchBucket' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });

  fastify.get('/:bucket/*', {
    schema: {
      tags: ['objects'],
      summary: 'Download an object',
      description: 'Downloads an object from the specified bucket',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket',
          },
        },
        required: ['bucket'],
      },
      response: {
        200: {
          description: 'Object downloaded successfully',
          type: 'string',
          content: {
            'application/octet-stream': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
        404: {
          description: 'Object or bucket not found',
          type: 'object',
          properties: {
            error: {
              type: 'string',
              enum: ['NoSuchKey', 'NoSuchBucket'],
            },
          },
        },
        500: {
          description: 'Internal server error',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: ObjectParams }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        const key = request.params['*'];

        const objectData = await s3Service.getObject({ bucket, key });
        const metadata = await s3Service.getObjectMetadata(bucket, key);

        // Set content type from metadata if available, otherwise default to binary
        const contentType = metadata?.contentType || 'application/octet-stream';
        reply.type(contentType).send(objectData);
      } catch (error: any) {
        if (error.message === 'NoSuchKey') {
          reply.code(404).send({ error: 'NoSuchKey' });
        } else if (error.message === 'NoSuchBucket') {
          reply.code(404).send({ error: 'NoSuchBucket' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });

  fastify.delete('/:bucket/*', {
    schema: {
      tags: ['objects'],
      summary: 'Delete an object',
      description: 'Deletes an object from the specified bucket',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket',
          },
        },
        required: ['bucket'],
      },
      response: {
        204: {
          description: 'Object deleted successfully',
          type: 'string',
        },
        404: {
          description: 'Bucket not found',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        500: {
          description: 'Internal server error',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: ObjectParams }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        const key = request.params['*'];

        await s3Service.deleteObject({ bucket, key });

        reply.code(204).send();
      } catch (error: any) {
        if (error.message === 'NoSuchKey') {
          reply.code(204).send();
        } else if (error.message === 'NoSuchBucket') {
          reply.code(404).send({ error: 'NoSuchBucket' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });
}
