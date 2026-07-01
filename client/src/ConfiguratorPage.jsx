import { useState, useContext } from "react";
import {
  Alert, Badge, Button, Card, Col, Form, ListGroup,
  Row, Spinner
} from "react-bootstrap";
import { useLocation, useNavigate } from "react-router";
import { API } from "./API";
import {
  availabilityContext, catalogContext, computeOrderPrice,
  computeUnitPrice, userContext, waitingContext
} from "./Miscellaneous";

function ConfiguratorPage({ onOrderSubmitted, setErrors }) {
  const catalog = useContext(catalogContext);
  const availability = useContext(availabilityContext);
  const user = useContext(userContext);
  const waiting = useContext(waitingContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [draft, setDraft] = useState(() => location.state?.draft ?? []);
  const [submitting, setSubmitting] = useState(false);

  if (!catalog || !user) return null;

  const sizesMap = Object.fromEntries(catalog.sizes.map(s => [s.size, s]));

  const effectiveAvailability = { ...availability };
  for (const sw of draft) {
    effectiveAvailability[sw.size] = (effectiveAvailability[sw.size] ?? 0) - sw.quantity;
  }

  const { total, discount, totalSandwiches } = computeOrderPrice(draft, sizesMap);

  const addSandwich = sandwich => {
    setDraft(d => [...d, { ...sandwich, id: Date.now() }]);
  };

  const removeSandwich = id => {
    setDraft(d => d.filter(sw => sw.id !== id));
  };

  const handleSubmit = () => {
    setSubmitting(true);
    const payload = draft.map(({ size, mainIngredientId, breadId, ingredientIds, dressingIds, quantity }) => ({
      size, mainIngredientId, breadId, ingredientIds, dressingIds, quantity
    }));
    API.submitOrder(payload)
      .then(() => {
        setErrors([]);
        setDraft([]);
        onOrderSubmitted();
        navigate("/orders");
      })
      .catch(errs => setErrors(errs))
      .finally(() => setSubmitting(false));
  };

  const anyOverAvailability = draft.some(sw => effectiveAvailability[sw.size] < 0);

  return (
    <Row className="g-4">
      <Col lg={6}>
        <SandwichForm
          catalog={catalog}
          effectiveAvailability={effectiveAvailability}
          sizesMap={sizesMap}
          onAdd={addSandwich}
          disabled={waiting || submitting}
        />
      </Col>
      <Col lg={6}>
        <DraftOrderPanel
          draft={draft}
          catalog={catalog}
          sizesMap={sizesMap}
          effectiveAvailability={effectiveAvailability}
          total={total}
          discount={discount}
          totalSandwiches={totalSandwiches}
          userCredit={user.credit}
          onRemove={removeSandwich}
          onSubmit={handleSubmit}
          onCancel={() => navigate("/")}
          submitting={submitting}
          disabled={waiting || submitting}
          anyOverAvailability={anyOverAvailability}
        />
      </Col>
    </Row>
  );
}

function SandwichForm({ catalog, effectiveAvailability, sizesMap, onAdd, disabled }) {
  const [size, setSize] = useState("");
  const [mainIngredientId, setMainIngredientId] = useState("");
  const [breadId, setBreadId] = useState("");
  const [ingredientIds, setIngredientIds] = useState([]);
  const [dressingIds, setDressingIds] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [formErrors, setFormErrors] = useState([]);

  const sizeData = size ? sizesMap[size] : null;
  const unitPrice = sizeData ? computeUnitPrice(sizeData, ingredientIds.length) : null;

  const effectiveAvail = size ? (effectiveAvailability[size] ?? 0) : null;
  const sizeUnavailable = effectiveAvail !== null && effectiveAvail <= 0;

  const toggleIngredient = id => {
    setIngredientIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleDressing = id => {
    if (!sizeData) return;
    setDressingIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= sizeData.maxDressings) return prev;
      return [...prev, id];
    });
  };

  const handleAdd = () => {
    const errs = [];
    if (!size) errs.push("Please select a size");
    if (!mainIngredientId) errs.push("Please select a main ingredient");
    if (!breadId) errs.push("Please select a bread type");
    if (quantity < 1) errs.push("Quantity must be at least 1");

    if (sizeData && effectiveAvailability[size] < quantity)
      errs.push(`Only ${Math.max(0, effectiveAvailability[size])} ${size} sandwich(es) available`);

    if (errs.length > 0) { setFormErrors(errs); return; }

    onAdd({
      size,
      mainIngredientId: parseInt(mainIngredientId),
      breadId: parseInt(breadId),
      ingredientIds,
      dressingIds,
      quantity
    });
    setFormErrors([]);
    setSize(""); setMainIngredientId(""); setBreadId("");
    setIngredientIds([]); setDressingIds([]); setQuantity(1);
  };

  const extraIngredients = sizeData ? Math.max(0, ingredientIds.length - sizeData.maxIngredients) : 0;

  return (
    <Card>
      <Card.Header as="h5"><i className="bi bi-plus-circle"/> Configure a Sandwich</Card.Header>
      <Card.Body>
        {formErrors.length > 0 && (
          <Alert variant="warning" onClose={() => setFormErrors([])} dismissible>
            {formErrors.map((e, i) => <div key={i}>{e}</div>)}
          </Alert>
        )}

        <Form.Group className="mb-3">
          <Form.Label><strong>Size</strong></Form.Label>
          <Form.Select value={size} onChange={e => { setSize(e.target.value); setIngredientIds([]); setDressingIds([]); }} disabled={disabled}>
            <option value="">— choose size —</option>
            {catalog.sizes.map(s => (
              <option key={s.size} value={s.size} disabled={(effectiveAvailability[s.size] ?? 0) <= 0}>
                {s.size === "S" ? "Small" : s.size === "M" ? "Medium" : "Large"} ({s.size}) —
                €{s.price.toFixed(2)} — available: {Math.max(0, effectiveAvailability[s.size] ?? 0)}
              </option>
            ))}
          </Form.Select>
          {sizeData && (
            <Form.Text>
              Includes {sizeData.maxIngredients} ingredients, up to {sizeData.maxDressings} dressing(s)
              {extraIngredients > 0 && <span className="text-danger"> · {extraIngredients} extra ingredient{extraIngredients > 1 ? "s" : ""} (+{extraIngredients * 30}%)</span>}
            </Form.Text>
          )}
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label><strong>Main Ingredient</strong></Form.Label>
          <Form.Select value={mainIngredientId} onChange={e => setMainIngredientId(e.target.value)} disabled={disabled || !size}>
            <option value="">— choose —</option>
            {catalog.mainIngredients.map(i => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </Form.Select>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label><strong>Bread</strong></Form.Label>
          <Form.Select value={breadId} onChange={e => setBreadId(e.target.value)} disabled={disabled || !size}>
            <option value="">— choose —</option>
            {catalog.breadTypes.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Form.Select>
        </Form.Group>

        {sizeData && (
          <>
            <Form.Group className="mb-3">
              <Form.Label>
                <strong>Optional Ingredients</strong>
                <Badge bg="secondary" className="ms-2">{ingredientIds.length} selected</Badge>
                {ingredientIds.length > sizeData.maxIngredients && (
                  <Badge bg="warning" text="dark" className="ms-1">
                    {ingredientIds.length - sizeData.maxIngredients} extra
                  </Badge>
                )}
              </Form.Label>
              <Row>
                {catalog.ingredients.map(i => (
                  <Col key={i.id} xs={6}>
                    <Form.Check
                      type="checkbox"
                      label={i.name}
                      checked={ingredientIds.includes(i.id)}
                      onChange={() => toggleIngredient(i.id)}
                      disabled={disabled}
                    />
                  </Col>
                ))}
              </Row>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>
                <strong>Dressings</strong>
                <Badge bg="secondary" className="ms-2">{dressingIds.length}/{sizeData.maxDressings}</Badge>
              </Form.Label>
              <Row>
                {catalog.dressings.map(d => (
                  <Col key={d.id} xs={6}>
                    <Form.Check
                      type="checkbox"
                      label={d.name}
                      checked={dressingIds.includes(d.id)}
                      onChange={() => toggleDressing(d.id)}
                      disabled={disabled || (!dressingIds.includes(d.id) && dressingIds.length >= sizeData.maxDressings)}
                    />
                  </Col>
                ))}
              </Row>
            </Form.Group>
          </>
        )}

        <Form.Group className="mb-3">
          <Form.Label><strong>Quantity</strong></Form.Label>
          <Form.Control
            type="number"
            min={1}
            max={sizeData ? Math.max(1, effectiveAvailability[size] ?? 1) : 1}
            value={quantity}
            onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            onFocus={e => e.target.select()}
            disabled={disabled || !size}
            style={{ width: "100px" }}
          />
        </Form.Group>

        {unitPrice !== null && (
          <div className="mb-3">
            Unit price: <strong>€{unitPrice.toFixed(2)}</strong>
            {quantity > 1 && <> × {quantity} = <strong>€{(unitPrice * quantity).toFixed(2)}</strong></>}
          </div>
        )}

        <Button
          variant="primary"
          onClick={handleAdd}
          disabled={disabled || !size || sizeUnavailable}
        >
          <i className="bi bi-plus"/> Add to Order
        </Button>
      </Card.Body>
    </Card>
  );
}

function DraftOrderPanel({
  draft, catalog, sizesMap, effectiveAvailability,
  total, discount, totalSandwiches,
  userCredit, onRemove, onSubmit, onCancel,
  submitting, disabled, anyOverAvailability
}) {
  const mainIngrMap = Object.fromEntries(catalog.mainIngredients.map(i => [i.id, i.name]));
  const breadMap = Object.fromEntries(catalog.breadTypes.map(b => [b.id, b.name]));
  const ingredMap = Object.fromEntries(catalog.ingredients.map(i => [i.id, i.name]));
  const dressingMap = Object.fromEntries(catalog.dressings.map(d => [d.id, d.name]));

  const insufficientCredit = total > userCredit;
  const canSubmit = draft.length > 0 && !anyOverAvailability && !insufficientCredit && !disabled;

  return (
    <Card>
      <Card.Header as="h5">
        <i className="bi bi-cart"/> Current Order
        {totalSandwiches > 0 && (
          <Badge bg="secondary" className="ms-2">{totalSandwiches} sandwich{totalSandwiches > 1 ? "es" : ""}</Badge>
        )}
      </Card.Header>
      <Card.Body>
        {draft.length === 0 ? (
          <p className="text-muted"><em>No sandwiches added yet. Configure one on the left.</em></p>
        ) : (
          <ListGroup className="mb-3">
            {draft.map(sw => {
              const sizeData = sizesMap[sw.size];
              const unitPrice = sizeData ? computeUnitPrice(sizeData, sw.ingredientIds.length) : 0;
              const overAvail = effectiveAvailability[sw.size] < 0;
              return (
                <ListGroup.Item key={sw.id} variant={overAvail ? "danger" : ""}>
                  <Row className="align-items-center">
                    <Col>
                      <strong>{sw.size}</strong>
                      {" · "}{mainIngrMap[sw.mainIngredientId]}
                      {" · "}{breadMap[sw.breadId]}
                      {sw.ingredientIds.length > 0 && (
                        <><br/><small className="text-muted">
                          {sw.ingredientIds.map(id => ingredMap[id]).join(", ")}
                        </small></>
                      )}
                      {sw.dressingIds.length > 0 && (
                        <><br/><small className="text-muted">
                          Dressings: {sw.dressingIds.map(id => dressingMap[id]).join(", ")}
                        </small></>
                      )}
                      {overAvail && (
                        <><br/><Badge bg="danger">Exceeds availability</Badge></>
                      )}
                    </Col>
                    <Col md="auto" className="text-end">
                      <div>×{sw.quantity} — €{(unitPrice * sw.quantity).toFixed(2)}</div>
                      <Button
                        variant="link"
                        size="sm"
                        className="text-danger p-0"
                        onClick={() => onRemove(sw.id)}
                        disabled={disabled}
                      >
                        remove
                      </Button>
                    </Col>
                  </Row>
                </ListGroup.Item>
              );
            })}
          </ListGroup>
        )}

        {draft.length > 0 && (
          <div className="mb-3 p-2 bg-light rounded">
            {discount > 0 && (
              <div className="text-success">
                <i className="bi bi-tag"/> 20% discount applied (4+ sandwiches)
              </div>
            )}
            <div>
              Total: <strong>€{total.toFixed(2)}</strong>
              {discount > 0 && <Badge bg="success" className="ms-2">-20%</Badge>}
            </div>
            <div className={insufficientCredit ? "text-danger" : "text-muted"}>
              Your credit: €{userCredit.toFixed(2)}
              {insufficientCredit && <> — <strong>Insufficient credit</strong></>}
            </div>
          </div>
        )}

        {anyOverAvailability && (
          <Alert variant="danger" className="mb-3">
            Some sizes exceed current availability. Remove the highlighted sandwiches.
          </Alert>
        )}

        <div className="d-flex gap-2">
          <Button
            variant="success"
            onClick={onSubmit}
            disabled={!canSubmit || submitting}
          >
            {submitting && <Spinner as="span" animation="border" size="sm" className="me-1"/>}
            Confirm Order
          </Button>
          <Button variant="outline-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </Card.Body>
    </Card>
  );
}

export { ConfiguratorPage };
