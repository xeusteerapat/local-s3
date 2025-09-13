import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { S3Service } from '../services/s3Service';

interface BucketParams {
  bucket: string;
}

export async function bucketRoutes(
  fastify: FastifyInstance,
  options: { s3Service: S3Service },
) {
  const { s3Service } = options;

  fastify.get('/', {
    schema: {
      tags: ['buckets'],
      summary: 'List all buckets',
      description: 'Returns a list of all buckets in the local S3 service',
      response: {
        200: {
          description: 'Successful response',
          content: {
            'application/xml': {
              schema: { type: 'string' },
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
    handler: async (_request: FastifyRequest, reply: FastifyReply) => {
      try {
        const buckets = await s3Service.listBuckets();

        const xmlResponse = `<?xml version="1.0" encoding="UTF-8"?>
          <ListAllMyBucketsResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
            <Buckets>
              ${buckets
                .map(
                  (bucket) => `
              <Bucket>
                <Name>${bucket.Name}</Name>
                <CreationDate>${bucket.CreationDate.toISOString()}</CreationDate>
              </Bucket>
              `,
                )
                .join('')}
            </Buckets>
          </ListAllMyBucketsResult>`;

        reply.type('application/xml').send(xmlResponse);
      } catch (error) {
        reply.code(500).send({ error: 'Internal Server Error' });
      }
    },
  });

  fastify.put('/:bucket', {
    schema: {
      tags: ['buckets'],
      summary: 'Create a bucket',
      description: 'Creates a new bucket with the specified name',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket to create',
          },
        },
        required: ['bucket'],
      },
      response: {
        200: {
          description: 'Bucket created successfully',
          type: 'object',
          properties: {
            message: { type: 'string' },
          },
        },
        409: {
          description: 'Bucket already exists',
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
      request: FastifyRequest<{ Params: BucketParams }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        await s3Service.createBucket(bucket);

        reply.code(200).send({ message: 'Bucket created successfully' });
      } catch (error: any) {
        if (error.message === 'BucketAlreadyExists') {
          reply.code(409).send({ error: 'BucketAlreadyExists' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });

  fastify.delete('/:bucket', {
    schema: {
      tags: ['buckets'],
      summary: 'Delete a bucket',
      description: 'Deletes an empty bucket',
      params: {
        type: 'object',
        properties: {
          bucket: {
            type: 'string',
            description: 'Name of the bucket to delete',
          },
        },
        required: ['bucket'],
      },
      response: {
        204: {
          description: 'Bucket deleted successfully',
          type: 'string',
        },
        404: {
          description: 'Bucket not found',
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        409: {
          description: 'Bucket not empty',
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
      request: FastifyRequest<{ Params: BucketParams }>,
      reply: FastifyReply,
    ) => {
      try {
        const { bucket } = request.params;
        await s3Service.deleteBucket(bucket);

        reply.code(204).send();
      } catch (error: any) {
        if (error.message === 'NoSuchBucket') {
          reply.code(404).send({ error: 'NoSuchBucket' });
        } else if (error.message === 'BucketNotEmpty') {
          reply.code(409).send({ error: 'BucketNotEmpty' });
        } else {
          reply.code(500).send({ error: 'Internal Server Error' });
        }
      }
    },
  });
}
