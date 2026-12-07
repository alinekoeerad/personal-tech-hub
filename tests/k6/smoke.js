import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 5,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<250"],
  },
};

const HUB_URL = __ENV.HUB_BASE_URL || "http://hub.localhost";

export default function () {
  const healthRes = http.get(`${HUB_URL}/api/v1/health`);
  check(healthRes, {
    "health status is 200": (r) => r.status === 200,
    "health status is ok": (r) => r.json("status") === "ok",
    "security header nosniff present": (r) => r.headers["X-Content-Type-Options"] === "nosniff",
  });

  const homeRes = http.get(`${HUB_URL}/`);
  check(homeRes, {
    "portfolio home is 200": (r) => r.status === 200,
    "stealth showcase hides /admin": (r) => !r.body.includes("/admin"),
    "stealth showcase hides /login": (r) => !r.body.includes("/login"),
  });

  sleep(1);
}
