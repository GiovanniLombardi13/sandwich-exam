const SERVER_BASE = "http://localhost:3001/api/";

const APICall = async (endpoint, method = "GET", body = undefined, headers = undefined, expectResponse = true) => {
  let errors = [];
  try {
    const response = await fetch(new URL(endpoint, SERVER_BASE), {
      method,
      body,
      headers,
      credentials: "include"
    });

    if (response.ok) {
      if (expectResponse) return await response.json();
    } else {
      try {
        const parsed = await response.json();
        errors = parsed.errors;
      } catch {
        errors = ["Authorization error"];
      }
    }
  } catch {
    throw ["Failed to contact the server"];
  }

  if (errors.length !== 0) throw errors;
};

const fetchCatalog = async () => await APICall("catalog");

const fetchAvailability = async () => await APICall("availability");

const getOrders = async () => await APICall("orders");

const submitOrder = async sandwiches => await APICall(
  "orders",
  "POST",
  JSON.stringify({ sandwiches }),
  { "Content-Type": "application/json" },
  false
);

const deleteOrder = async id => await APICall(
  `orders/${id}`,
  "DELETE",
  undefined,
  undefined,
  false
);

const login = async (email, password) => await APICall(
  "session",
  "POST",
  JSON.stringify({ username: email, password }),
  { "Content-Type": "application/json" }
);

const loginTotp = async code => await APICall(
  "login-totp",
  "POST",
  JSON.stringify({ code }),
  { "Content-Type": "application/json" }
);

const logout = async () => await APICall("session", "DELETE", undefined, undefined, false);

const fetchCurrentUser = async () => await APICall("session/current");

const API = {
  fetchCatalog,
  fetchAvailability,
  getOrders,
  submitOrder,
  deleteOrder,
  login,
  loginTotp,
  logout,
  fetchCurrentUser
};

export { API };
