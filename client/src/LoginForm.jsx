import { useState } from "react";
import { Button, Card, Col, Container, Form, Row, Spinner } from "react-bootstrap";
import { Link } from "react-router";
import validator from "validator";

function LoginForm({ loginCbk, errorAlertActive }) {
  const [email, setEmail] = useState("u1@p.it");
  const [password, setPassword] = useState("password");

  const [emailError, setEmailError] = useState("");
  const [passwordValid, setPasswordValid] = useState(true);
  const [waiting, setWaiting] = useState(false);

  const handleSubmit = e => {
    e.preventDefault();
    const trimmed = email.trim();
    const emailErr = validator.isEmpty(trimmed) ? "Email must not be empty"
      : !validator.isEmail(trimmed) ? "Not a valid email" : "";
    const pwOk = !validator.isEmpty(password);

    if (!emailErr && pwOk) {
      setWaiting(true);
      loginCbk(email, password, () => setWaiting(false));
    } else {
      setEmailError(emailErr);
      setPasswordValid(pwOk);
    }
  };

  return (
    <Container fluid style={{ marginTop: errorAlertActive ? "2rem" : "6rem" }}>
      <Row className="justify-content-evenly">
        <Col md="3">
          <Link to="/"><i className="bi bi-arrow-left"/> Back</Link>
        </Col>
        <Col style={{ maxWidth: "50rem", minWidth: "30rem" }}>
          <Card>
            <Card.Header as="h2">Login</Card.Header>
            <Container style={{ marginTop: "0.5rem", padding: "1rem" }}>
              <Form noValidate onSubmit={handleSubmit}>
                <Row className="mb-3">
                  <Form.Group as={Col}>
                    <Form.Label>Email</Form.Label>
                    <Form.Control
                      isInvalid={!!emailError}
                      type="email"
                      placeholder="mail@provider.com"
                      value={email}
                      autoFocus
                      onChange={e => { setEmail(e.target.value); setEmailError(""); }}
                    />
                    <Form.Control.Feedback type="invalid">{emailError}</Form.Control.Feedback>
                  </Form.Group>
                </Row>
                <Row className="mb-3">
                  <Form.Group as={Col}>
                    <Form.Label>Password</Form.Label>
                    <Form.Control
                      isInvalid={!passwordValid}
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={e => { setPassword(e.target.value); setPasswordValid(true); }}
                    />
                    <Form.Control.Feedback type="invalid">Password must not be empty</Form.Control.Feedback>
                  </Form.Group>
                </Row>
                <Button type="submit" disabled={waiting}>
                  {waiting && <Spinner as="span" animation="border" size="sm" className="me-1"/>}
                  Login
                </Button>
              </Form>
            </Container>
          </Card>
        </Col>
        <Col md="3"/>
      </Row>
    </Container>
  );
}

function TotpForm({ loginTotpCbk, errorAlertActive }) {
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [waiting, setWaiting] = useState(false);

  const handleSubmit = e => {
    e.preventDefault();
    const trimmed = code.trim();
    const err = validator.isEmpty(trimmed) ? "Code must not be empty"
      : trimmed.length !== 6 ? "Code must be exactly 6 digits" : "";

    if (!err) {
      setWaiting(true);
      loginTotpCbk(code, () => { setWaiting(false); setCode(""); });
    } else {
      setCodeError(err);
    }
  };

  return (
    <Container fluid style={{ marginTop: errorAlertActive ? "2rem" : "6rem" }}>
      <Row className="justify-content-evenly">
        <Col md="3">
          <Link to="/"><i className="bi bi-arrow-left"/> Back</Link>
        </Col>
        <Col style={{ maxWidth: "50rem", minWidth: "30rem" }}>
          <Card>
            <Card.Header as="h2">Two-Factor Authentication</Card.Header>
            <Container style={{ marginTop: "0.5rem", padding: "1rem" }}>
              <Form noValidate onSubmit={handleSubmit}>
                <Row className="mb-3">
                  <Form.Group as={Col}>
                    <Form.Label>Code from your authenticator app</Form.Label>
                    <Form.Control
                      isInvalid={!!codeError}
                      type="text"
                      placeholder="123456"
                      value={code}
                      autoFocus
                      onChange={e => { setCode(e.target.value); setCodeError(""); }}
                    />
                    <Form.Control.Feedback type="invalid">{codeError}</Form.Control.Feedback>
                  </Form.Group>
                </Row>
                <Button type="submit" disabled={waiting} className="me-2">
                  {waiting && <Spinner as="span" animation="border" size="sm" className="me-1"/>}
                  Verify
                </Button>
                <Link to="/"><Button variant="secondary">Skip</Button></Link>
              </Form>
            </Container>
          </Card>
        </Col>
        <Col md="3"/>
      </Row>
    </Container>
  );
}

export { LoginForm, TotpForm };
