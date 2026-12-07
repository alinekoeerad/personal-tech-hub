import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 5,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<200"],
  },
};

const BASE_URL = __ENV.API_BASE_URL || "http://api.localhost";

export default function () {
  const healthRes = http.get(`${BASE_URL}/healthz`);
  check(healthRes, {
    "healthz status is 200": (r) => r.status === 200,
    "healthz status is ok": (r) => r.json("status") === "ok",
  });

  const metricsRes = http.get(`${BASE_URL}/metrics`);
  check(metricsRes, {
    "metrics status is 200": (r) => r.status === 200,
  });

  sleep(1);
}
