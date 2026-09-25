import { PrismaClient } from '../generated/client/index.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

function getDbConfig(connectionString?: string) {
    const baseOptions = {
        connectionLimit: 25,
        connectTimeout: 10000,
        acquireTimeout: 10000,
        idleTimeout: 30,
        allowPublicKeyRetrieval: true,
        ssl: false,
    };

    if (!connectionString) {
        return {
            host: '127.0.0.1',
            port: 3306,
            user: 'root',
            password: 'password',
            database: 'scrape',
            ...baseOptions,
        };
    }

    try {
        const url = new URL(connectionString);
        return {
            host: url.hostname || '127.0.0.1',
            port: Number(url.port) || 3306,
            user: decodeURIComponent(url.username || 'root'),
            password: decodeURIComponent(url.password || ''),
            database: decodeURIComponent(url.pathname.replace(/^\//, '') || 'scrape'),
            ...baseOptions,
        };
    } catch {
        return {
            host: '127.0.0.1',
            port: 3306,
            user: 'root',
            password: 'password',
            database: 'scrape',
            ...baseOptions,
        };
    }
}

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
    prismaAdapter: PrismaMariaDb | undefined;
};

function createPrismaClient(): PrismaClient {
    if (!globalForPrisma.prismaAdapter) {
        const dbConfig = getDbConfig(process.env.DATABASE_URL);
        globalForPrisma.prismaAdapter = new PrismaMariaDb(dbConfig);
    }
    return new PrismaClient({ adapter: globalForPrisma.prismaAdapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
}
