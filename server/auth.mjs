import passport from "passport";
import session from "express-session";
import LocalStrategy from "passport-local";

function initAuthentication(app, db) {
  passport.use(new LocalStrategy((email, password, done) => {
    db.authUser(email.toLowerCase(), password)
      .then(user => {
        if (user) done(null, user);
        else done({ status: 401, msg: "Incorrect username and/or password" }, false);
      })
      .catch(() => done({ status: 500, msg: "Database error" }, false));
  }));

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser((id, done) => {
    db.getUser(id)
      .then(user => done(null, user))
      .catch(e => done(e, null));
  });

  app.use(session({
    secret: "sandwich-app-secret-586e60fdeb6f34186ae165a0cea7ee1d",
    resave: false,
    saveUninitialized: false
  }));

  app.use(passport.initialize());
  app.use(passport.session());
}

function isLoggedIn(req, res, next) {
  if (req.isAuthenticated()) return next();
  return res.status(401).json({ errors: ["Not authenticated"] });
}

export { initAuthentication, isLoggedIn };
