FROM node:22-alpine
RUN apk add --no-cache tzdata
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY map ./map
COPY public ./public
RUN mkdir data && chown node:node data
USER node
ENV DATA_DIR=/app/data TZ=Asia/Kolkata
EXPOSE 3000
CMD ["node", "server.js"]
