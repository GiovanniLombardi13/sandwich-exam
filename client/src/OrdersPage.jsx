import { useContext, useState } from "react";
import {
  Accordion, Badge, Button, Col, OverlayTrigger,
  Popover, Row, Spinner
} from "react-bootstrap";
import { useNavigate } from "react-router";
import { API } from "./API";
import { userContext, waitingContext } from "./Miscellaneous";

function OrdersPage({ orders, loggedInTotp, onOrderDeleted, setErrors, refreshAvailability }) {
  const user = useContext(userContext);
  const waiting = useContext(waitingContext);

  if (!user) return null;

  if (!orders) {
    return <p className="text-muted"><em>Loading orders…</em></p>;
  }

  if (orders.length === 0) {
    return <p className="text-muted"><em>No confirmed orders yet.</em></p>;
  }

  return (
    <div>
      <h4 className="mb-3"><i className="bi bi-list-ul"/> My Orders</h4>
      <Accordion alwaysOpen>
        {orders.map(order => (
          <OrderItem
            key={order.id}
            order={order}
            loggedInTotp={loggedInTotp}
            onDeleted={onOrderDeleted}
            setErrors={setErrors}
            refreshAvailability={refreshAvailability}
            disabled={waiting}
          />
        ))}
      </Accordion>
    </div>
  );
}

function OrderItem({ order, loggedInTotp, onDeleted, setErrors, refreshAvailability, disabled }) {
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const totalSandwiches = order.sandwiches.reduce((s, sw) => s + sw.quantity, 0);
  const discount = totalSandwiches >= 4 ? 0.20 : 0;

  const handleDuplicate = () => {
    const draft = order.sandwiches.map(sw => ({
      id: Date.now() + sw.id,
      size: sw.size,
      mainIngredientId: sw.mainIngredientId,
      breadId: sw.breadId,
      ingredientIds: sw.ingredients.map(i => i.id),
      dressingIds: sw.dressings.map(d => d.id),
      quantity: sw.quantity
    }));
    refreshAvailability().finally(() => {
      navigate("/configure", { state: { draft } });
    });
  };

  const handleDelete = () => {
    setDeleteOpen(false);
    setDeleting(true);
    API.deleteOrder(order.id)
      .then(() => {
        setErrors([]);
        onDeleted();
      })
      .catch(errs => setErrors(errs))
      .finally(() => setDeleting(false));
  };

  return (
    <Accordion.Item eventKey={String(order.id)}>
      <Accordion.Header>
        <span className="me-3">Order #{order.id}</span>
        <Badge bg="secondary" className="me-2">{totalSandwiches} sandwich{totalSandwiches > 1 ? "es" : ""}</Badge>
        <Badge bg="primary">€{order.totalPrice.toFixed(2)}</Badge>
        {discount > 0 && <Badge bg="success" className="ms-1">-20%</Badge>}
      </Accordion.Header>
      <Accordion.Body>
        {order.sandwiches.map(sw => (
          <SandwichDetail key={sw.id} sandwich={sw} />
        ))}

        <Row className="mt-3 g-2">
          <Col md="auto">
            <Button variant="outline-primary" size="sm" onClick={handleDuplicate} disabled={disabled || deleting}>
              <i className="bi bi-files"/> Duplicate as New Draft
            </Button>
          </Col>
          <Col md="auto">
            <OverlayTrigger
              show={deleteOpen}
              placement="top"
              overlay={
                <Popover>
                  <Popover.Header>Confirm deletion</Popover.Header>
                  <Popover.Body>
                    <p>90% of €{order.totalPrice.toFixed(2)} = <strong>€{(order.totalPrice * 0.9).toFixed(2)}</strong> will be refunded.</p>
                    <Button variant="danger" size="sm" onClick={handleDelete} disabled={deleting}>
                      {deleting && <Spinner as="span" animation="border" size="sm" className="me-1"/>}
                      Yes, delete
                    </Button>
                    {" "}
                    <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(false)}>Cancel</Button>
                  </Popover.Body>
                </Popover>
              }
            >
              <Button
                variant="outline-danger"
                size="sm"
                disabled={!loggedInTotp || disabled || deleting}
                onClick={() => setDeleteOpen(v => !v)}
                title={!loggedInTotp ? "2FA required to delete orders" : ""}
              >
                {deleting
                  ? <Spinner as="span" animation="border" size="sm"/>
                  : <><i className="bi bi-trash"/> Delete</>
                }
              </Button>
            </OverlayTrigger>
            {!loggedInTotp && (
              <small className="text-muted ms-2">Login with 2FA to enable deletion</small>
            )}
          </Col>
        </Row>
      </Accordion.Body>
    </Accordion.Item>
  );
}

function SandwichDetail({ sandwich }) {
  return (
    <Row className="mb-2 py-1 border-bottom align-items-start">
      <Col md="auto">
        <Badge bg="secondary">{sandwich.size}</Badge>
      </Col>
      <Col>
        <strong>{sandwich.mainIngredient}</strong> on <strong>{sandwich.bread}</strong>
        {sandwich.ingredients.length > 0 && (
          <div><small className="text-muted">+ {sandwich.ingredients.map(i => i.name).join(", ")}</small></div>
        )}
        {sandwich.dressings.length > 0 && (
          <div><small className="text-muted">Dressings: {sandwich.dressings.map(d => d.name).join(", ")}</small></div>
        )}
      </Col>
      <Col md="auto" className="text-end">
        <div>×{sandwich.quantity}</div>
        <div><small>€{sandwich.unitPrice.toFixed(2)} each</small></div>
      </Col>
    </Row>
  );
}

export { OrdersPage };
