npm ci --production
npm run prod:migrate
npm run prod:build
pm2 restart next && pm2 logs next
