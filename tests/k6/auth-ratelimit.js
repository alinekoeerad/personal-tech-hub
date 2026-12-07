import http from "k6/http";
import { check } from "k6";

export const options = {
  vus: 1,
  iterations: 18,
};

const HUB_URL = __ENV.HUB_BASE_URL || "http://hub.localhost";

export default function () {
  const payload = JSON.stringify({
    email: "brute-force-test@localhost",
    password: "WrongPassword123!",
  });

  const res = http.post(`${HUB_URL}/api/v1/auth/login`, payload, {
    headers: { "Content-Type": "application/json" },
  });

  if (__ITER < 15) {
    check(res, {
      "initial attempts return 401": (r) => r.status === 401,
    });
  } else {
    check(res, {
      "excess attempts blocked with 429": (r) => r.status === 429,
    });
  }
}
