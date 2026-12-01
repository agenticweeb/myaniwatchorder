import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

const noopRedis = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "get") return async () => null;
      if (prop === "set") return async () => null;
      if (prop === "del") return async () => 0;
      if (prop === "hgetall") return async () => null;
      if (prop === "hincrby") return async () => 0;
      if (prop === "zincrby") return async () => 0;
      if (prop === "lrange") return async () => [];
      if (prop === "lpush") return async () => 0;
      if (prop === "ltrim") return async () => "OK";
      return async () => null;
    },
  }
) as unknown as Redis;

export const redis: Redis =
  url && token
    ? new Redis({ url, token, cache: "default" })
    : noopRedis;
