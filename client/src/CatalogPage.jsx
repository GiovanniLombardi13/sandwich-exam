import { useContext } from "react";
import { Badge, Card, Col, ListGroup, Row } from "react-bootstrap";
import { availabilityContext, catalogContext } from "./Miscellaneous";

function CatalogPage() {
  const catalog = useContext(catalogContext);
  const availability = useContext(availabilityContext);

  if (!catalog) return null;

  return (
    <div>
      <h4 className="mb-3"><i className="bi bi-info-circle"/> Today's Availability</h4>
      <Row className="mb-4 g-3">
        {catalog.sizes.map(s => (
          <Col key={s.size} md="auto">
            <SizeCard size={s} available={availability?.[s.size] ?? "..."} />
          </Col>
        ))}
      </Row>

      <h4 className="mb-3"><i className="bi bi-card-list"/> Ingredients &amp; Options</h4>
      <Row className="g-3">
        <Col md={2}>
          <IngredientCard title="Main Ingredients" icon="bi-egg-fried" items={catalog.mainIngredients} />
        </Col>
        <Col md={2}>
          <IngredientCard title="Bread" icon="bi-cup-hot" items={catalog.breadTypes} />
        </Col>
        <Col md={5}>
          <IngredientCard title="Optional Ingredients" icon="bi-list-check" items={catalog.ingredients} />
        </Col>
        <Col md={3}>
          <IngredientCard title="Dressings" icon="bi-droplet" items={catalog.dressings} />
        </Col>
      </Row>
    </div>
  );
}

function SizeCard({ size, available }) {
  const colorMap = { S: "success", M: "warning", L: "danger" };
  const variant = colorMap[size.size] || "secondary";
  const unavailable = available <= 0;

  return (
    <Card border={variant} style={{ minWidth: "180px" }}>
      <Card.Header className={`bg-${variant} text-white`}>
        <strong>{size.size === "S" ? "Small" : size.size === "M" ? "Medium" : "Large"}</strong>
        {" "}({size.size})
      </Card.Header>
      <Card.Body>
        <Card.Text>Base price: <strong>€{size.price.toFixed(2)}</strong></Card.Text>
        <Card.Text>Includes: {size.maxIngredients} ingredient{size.maxIngredients > 1 ? "s" : ""}</Card.Text>
        <Card.Text>Max dressings: {size.maxDressings}</Card.Text>
        <Card.Text>
          Available:{" "}
          <Badge bg={unavailable ? "danger" : "success"}>
            {unavailable ? "Sold out" : available}
          </Badge>
          {" "}/ {size.dailyLimit}
        </Card.Text>
      </Card.Body>
    </Card>
  );
}

function IngredientCard({ title, icon, items }) {
  return (
    <Card>
      <Card.Header><i className={`bi ${icon}`}/> {title}</Card.Header>
      <ListGroup variant="flush">
        {items.map(item => (
          <ListGroup.Item key={item.id}>{item.name}</ListGroup.Item>
        ))}
      </ListGroup>
    </Card>
  );
}

export { CatalogPage };
