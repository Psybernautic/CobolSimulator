import express from "express";

const app = express();
const port = process.env.PORT || 4000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "cobol-currency-core-sim" });
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Simulation server listening on ${port}`);
});
