import { createContext } from "react";
import { Alert, Badge, Button, Container, Nav, Navbar } from "react-bootstrap";
import { Link, useNavigate } from "react-router";

const userContext = createContext();
const catalogContext = createContext();
const availabilityContext = createContext();
const waitingContext = createContext();

function MyNavbar({ user, loggedInTotp, logoutCbk }) {
  const navigate = useNavigate();

  return (
    <Navbar className="shadow" fixed="top" bg="light">
      <Container>
        <Navbar.Brand href="/" onClick={e => { e.preventDefault(); navigate("/"); }}>
          <i className="bi bi-bag"/> Sandwich Shop
        </Navbar.Brand>
        <Nav className="me-auto">
          {user && (
            <>
              <Nav.Link onClick={() => navigate("/configure")}>
                <i className="bi bi-plus-circle"/> New Order
              </Nav.Link>
              <Nav.Link onClick={() => navigate("/orders")}>
                <i className="bi bi-list-ul"/> My Orders
              </Nav.Link>
            </>
          )}
        </Nav>
        <Nav>
          {user ? (
            <Navbar.Text>
              {user.name}
              {" "}
              {loggedInTotp
                ? <Badge bg="success">2FA</Badge>
                : <Badge bg="secondary">No 2FA</Badge>}
              {" "}
              <Badge bg="info" text="dark">€{user.credit.toFixed(2)}</Badge>
              {" | "}
              <a href="/logout" onClick={e => { e.preventDefault(); logoutCbk(); }}>Logout</a>
            </Navbar.Text>
          ) : (
            <Nav.Link onClick={() => navigate("/login")}>
              Login <i className="bi bi-person-fill"/>
            </Nav.Link>
          )}
        </Nav>
      </Container>
    </Navbar>
  );
}

function ErrorsAlert({ errors, clear }) {
  return (
    <Alert variant="danger" dismissible onClose={clear} style={{ margin: "2rem", marginTop: "6rem" }}>
      {errors.length === 1 ? errors[0] : (
        <>Errors:<ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></>
      )}
    </Alert>
  );
}

function NotFoundPage() {
  return (
    <div style={{ textAlign: "center", paddingTop: "5rem" }}>
      <h1><i className="bi bi-exclamation-circle-fill"/> Page not found</h1>
      <p>Head back to the <Link to="/">app</Link>.</p>
    </div>
  );
}

function computeUnitPrice(sizeData, ingredientCount) {
  const extra = Math.max(0, ingredientCount - sizeData.maxIngredients);
  return Math.round(sizeData.price * (1 + extra * 0.30) * 100) / 100;
}

function computeOrderPrice(draft, sizesMap) {
  const totalSandwiches = draft.reduce((s, sw) => s + sw.quantity, 0);
  const totalBeforeDiscount = draft.reduce((s, sw) => {
    const sizeData = sizesMap[sw.size];
    if (!sizeData) return s;
    return s + computeUnitPrice(sizeData, sw.ingredientIds.length) * sw.quantity;
  }, 0);
  const discount = totalSandwiches >= 4 ? 0.20 : 0;
  const total = Math.round(totalBeforeDiscount * (1 - discount) * 100) / 100;
  return { total, discount, totalSandwiches };
}

export {
  MyNavbar,
  ErrorsAlert,
  NotFoundPage,
  userContext,
  catalogContext,
  availabilityContext,
  waitingContext,
  computeUnitPrice,
  computeOrderPrice
};
