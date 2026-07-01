import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import { useEffect, useState } from 'react';
import { Container, Spinner } from 'react-bootstrap';
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router';
import { API } from './API';
import { CatalogPage } from './CatalogPage';
import { ConfiguratorPage } from './ConfiguratorPage';
import { LoginForm, TotpForm } from './LoginForm';
import {
  ErrorsAlert, MyNavbar, NotFoundPage,
  availabilityContext, catalogContext, userContext, waitingContext
} from './Miscellaneous';
import { OrdersPage } from './OrdersPage';

function App() {
  const navigate = useNavigate();

  const [user, setUser] = useState(undefined);
  const [loggedInTotp, setLoggedInTotp] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [orders, setOrders] = useState(null);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    Promise.all([API.fetchCatalog(), API.fetchAvailability()])
      .then(([cat, avail]) => {
        setCatalog(cat);
        setAvailability(avail);
      })
      .catch(errs => setErrors(errs))
      .finally(() => setLoading(false));

    API.fetchCurrentUser()
      .then(u => {
        setUser(u);
        setLoggedInTotp(u.isTotp);
      })
      .catch(errs => {
        setErrors(errs.filter(e => e !== "Not authenticated"));
      });
  }, []);

  const refreshAvailability = () =>
    API.fetchAvailability()
      .then(avail => setAvailability(avail))
      .catch(errs => { setErrors(errs); return Promise.reject(errs); });

  const refreshUser = () =>
    API.fetchCurrentUser()
      .then(u => setUser(u))
      .catch(errs => setErrors(errs.filter(e => e !== "Not authenticated")));

  const refreshOrders = () =>
    API.getOrders()
      .then(o => setOrders(o))
      .catch(errs => setErrors(errs));

  const login = (email, password, onFinish) => {
    API.login(email, password)
      .then(u => {
        setErrors([]);
        setUser(u);
        setLoggedInTotp(u.isTotp);
        return refreshAvailability();
      })
      .catch(errs => setErrors(errs))
      .finally(() => onFinish?.());
  };

  const loginTotp = (code, onFinish) => {
    API.loginTotp(code)
      .then(() => {
        setErrors([]);
        setLoggedInTotp(true);
        navigate("/");
      })
      .catch(errs => setErrors(errs))
      .finally(() => onFinish?.());
  };

  const logout = () => {
    API.logout()
      .then(() => {
        setUser(undefined);
        setLoggedInTotp(false);
        setOrders(null);
      })
      .catch(errs => setErrors(errs.filter(e => e !== "Not authenticated")));
  };

  const handleOrderChange = () => {
    setWaiting(true);
    Promise.all([refreshAvailability(), refreshUser()])
      .finally(() => setWaiting(false));
  };

  // Reload orders whenever user logs in/out
  useEffect(() => {
    if (user) {
      refreshOrders();
    } else {
      setOrders(null);
    }
  }, [user]);

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Layout
            user={user}
            loggedInTotp={loggedInTotp}
            logoutCbk={logout}
            errors={errors}
            clearErrors={() => setErrors([])}
          />
        }
      >
        <Route
          path=""
          element={
            loading ? <LoadingSpinner/> : (
              <AppProviders catalog={catalog} availability={availability} user={user} waiting={waiting}>
                <PageLayout>
                  <CatalogPage/>
                </PageLayout>
              </AppProviders>
            )
          }
        />
        <Route
          path="login"
          element={
            loading ? <LoadingSpinner/> : (
              <LoginWithTotp
                user={user}
                loggedInTotp={loggedInTotp}
                loginCbk={login}
                loginTotpCbk={loginTotp}
                errorAlertActive={errors.length > 0}
              />
            )
          }
        />
        <Route
          path="configure"
          element={
            loading ? <LoadingSpinner/> : !user ? <Navigate replace to="/login"/> : (
              <AppProviders catalog={catalog} availability={availability} user={user} waiting={waiting}>
                <PageLayout>
                  <ConfiguratorPage
                    onOrderSubmitted={handleOrderChange}
                    setErrors={setErrors}
                  />
                </PageLayout>
              </AppProviders>
            )
          }
        />
        <Route
          path="orders"
          element={
            loading ? <LoadingSpinner/> : !user ? <Navigate replace to="/login"/> : (
              <AppProviders catalog={catalog} availability={availability} user={user} waiting={waiting}>
                <PageLayout>
                  <OrdersPage
                    orders={orders}
                    loggedInTotp={loggedInTotp}
                    onOrderDeleted={handleOrderChange}
                    setErrors={setErrors}
                    refreshAvailability={refreshAvailability}
                  />
                </PageLayout>
              </AppProviders>
            )
          }
        />
        <Route path="*" element={<NotFoundPage/>}/>
      </Route>
    </Routes>
  );
}

function Layout({ user, loggedInTotp, logoutCbk, errors, clearErrors }) {
  return (
    <>
      <MyNavbar user={user} loggedInTotp={loggedInTotp} logoutCbk={logoutCbk}/>
      {errors.length > 0 && <ErrorsAlert errors={errors} clear={clearErrors}/>}
      <Outlet/>
    </>
  );
}

function PageLayout({ children }) {
  return (
    <Container fluid style={{ paddingLeft: "2rem", paddingRight: "2rem", paddingTop: "6rem", paddingBottom: "2rem" }}>
      {children}
    </Container>
  );
}

function AppProviders({ catalog, availability, user, waiting, children }) {
  return (
    <catalogContext.Provider value={catalog}>
      <availabilityContext.Provider value={availability}>
        <userContext.Provider value={user}>
          <waitingContext.Provider value={waiting}>
            {children}
          </waitingContext.Provider>
        </userContext.Provider>
      </availabilityContext.Provider>
    </catalogContext.Provider>
  );
}

function LoginWithTotp({ user, loggedInTotp, loginCbk, loginTotpCbk, errorAlertActive }) {
  if (user) {
    if (user.canDoTotp && !loggedInTotp)
      return <TotpForm loginTotpCbk={loginTotpCbk} errorAlertActive={errorAlertActive}/>;
    return <Navigate replace to="/"/>;
  }
  return <LoginForm loginCbk={loginCbk} errorAlertActive={errorAlertActive}/>;
}

function LoadingSpinner() {
  return (
    <div className="position-absolute w-100 h-100 d-flex flex-column align-items-center justify-content-center">
      <Spinner animation="border" role="status">
        <span className="visually-hidden">Loading…</span>
      </Spinner>
    </div>
  );
}

export default App;
