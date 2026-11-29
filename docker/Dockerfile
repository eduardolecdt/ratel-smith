# syntax=docker/dockerfile:1.7
#
# Dockerfile do template base-nuxtjs.
#
# Build com BuildKit (clone via secret):
#   docker build \
#     --secret id=gitlab_token,env=GITLAB_TOKEN \
#     --build-arg GITLAB_REPO=<namespace>/frontend/nuxt-app \
#     -t registry.gitlab.com/<namespace>/frontend/nuxt-app:latest .

FROM node:lts-alpine

RUN apk add --no-cache git
RUN corepack enable

WORKDIR /home

ARG GITLAB_REPO=<GITLAB_NAMESPACE>/frontend/nuxt-app
ENV NITRO_PORT=80
ENV DIR_REPO=/home/nuxt-app

RUN --mount=type=secret,id=gitlab_token \
  GITLAB_TOKEN=$(cat /run/secrets/gitlab_token) && \
  git clone https://oauth2:${GITLAB_TOKEN}@gitlab.com/${GITLAB_REPO}.git ${DIR_REPO}

RUN rm -rf ${DIR_REPO}/node_modules ${DIR_REPO}/.git
RUN (cd ${DIR_REPO} && pnpm install --ignore-scripts && pnpm rebuild sharp esbuild @parcel/watcher core-js)
RUN (cd ${DIR_REPO} && pnpm run build)

ENTRYPOINT node ${DIR_REPO}/.output/server/index.mjs
