# Kalavix background remover (see compose.yml). The model is fetched once while building and checked; nothing is fetched while it runs.
FROM node:22-bookworm-slim AS model
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
ARG MODEL_URL
ARG MODEL_SHA256
RUN curl -fsSL --retry 3 -o /model.onnx "$MODEL_URL" && echo "$MODEL_SHA256  /model.onnx" | sha256sum -c -

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
# the install scripts would only fetch graphics card files; the processor version is in the package itself
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && rm -rf node_modules/onnxruntime-node/bin/napi-v*/win32 node_modules/onnxruntime-node/bin/napi-v*/darwin node_modules/onnxruntime-node/bin/napi-v*/linux/arm64
COPY --from=model /model.onnx ./model.onnx
COPY *.mjs ./
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
