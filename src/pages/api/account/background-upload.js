import { IncomingForm } from 'formidable';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { saveFile } from '@/lib/utils/fileUtils';
import { isPathInside } from '@/lib/utils/serverUtils';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function uploadBackground(request, response) {
    if (request.socket.bytesRead > 2_107_638) {
        return response
            .status(HTTP_CODE.REQUEST_ENTITY_TOO_LARGE)
            .send({ error: 'Request entity too large.' });
    }
    const username = request.session?.username;

    if (!username) {
        return response
            .status(HTTP_CODE.UNAUTHORIZED)
            .json({ error: 'Unauthorized' });
    }

    let data;
    try {
        data = await new Promise((resolve, reject) => {
            const form = new IncomingForm({ maxFileSize: 2_000_000 });

            form.parse(request, (error, fields, files) => {
                if (error) {
                    return reject(error);
                }
                return resolve({ fields, files });
            });
        });
    } catch (error) {
        logger.error(error);
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    const uploaded = data?.files?.file;
    const file = Array.isArray(uploaded) ? uploaded[0] : uploaded;

    if (!file || file.mimetype !== 'image/png') {
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    // Hard cap of 2MBs for custom backgrounds
    if (file.size > 2_000_000) {
        return response
            .status(HTTP_CODE.REQUEST_ENTITY_TOO_LARGE)
            .send({ error: 'Request entity too large.' });
    }

    const fileBuffer = await readFile(file.filepath);
    if (
        fileBuffer.length < PNG_MAGIC.length ||
        !fileBuffer.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)
    ) {
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid PNG file.' });
    }

    let user = await prisma.user.findFirst({
        where: {
            username,
        },
        select: {
            username: true,
        },
    });

    if (!user) {
        return response
            .status(HTTP_CODE.UNAUTHORIZED)
            .json({ error: 'Unauthorized' });
    }

    const filepath = path.resolve(CACHE.BACKGROUNDS, `${user.username}.png`);
    if (!isPathInside(CACHE.BACKGROUNDS, filepath)) {
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    try {
        await saveFile(filepath, fileBuffer);

        user = await prisma.user.update({
            where: {
                username,
            },
            data: {
                background: `${user.username}.png`,
            },
        });
    } catch (error) {
        logger.error(error);
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    try {
        await makeBanner(user);
    } catch (error) {
        logger.error(error);
    }

    return response.status(HTTP_CODE.OK).send();
}

const handler = ncWithSession().post(uploadBackground);

export const config = {
    api: {
        bodyParser: false,
    },
};

export default handler;