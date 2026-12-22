import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { bySymbol } from "../lib/catalog";
import { indexUpTo } from "../lib/finance";
import { day, money } from "../lib/format";
import { historyQuery } from "../lib/queries";
import { toast } from "../lib/toast";
import { userData } from "../lib/userData";
import { Dialog } from "./ui";

/** Records a practice purchase at a past or current closing price. */
export default function TradeForm({ symbol, onClose }) {
  const stock = bySymbol.get(symbol);
  const { data: history } = useQuery(historyQuery(symbol));
  const [quantity, setQuantity] = useState("10");
  const [picked, setPicked] = useState(null);
  const date = picked ?? history?.t.at(-1) ?? "";
  const i = history && date ? indexUpTo(history.t, date) : -1;
  const closing = i >= 0 ? history.c[i] : null;
  const total = closing && Number(quantity) > 0 ? closing * Number(quantity) : null;

  const submit = (event) => {
    event.preventDefault();
    userData.addTrade({ symbol, date: history.t[i], quantity: Number(quantity), price: closing });
    toast(`${stock.name} added to your practice portfolio`);
    onClose();
  };

  return (
    <Dialog title={`Practice buy: ${stock.name}`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5">
        <label className="grid gap-1.5 font-medium">Number of shares
          <input className="field" type="number" required min="1" max="10000000" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </label>
        <label className="grid gap-1.5 font-medium">Purchase date
          <input className="field" type="date" required min={history?.t[0]} max={history?.t.at(-1)} value={date} onChange={(e) => setPicked(e.target.value)} />
        </label>
        <p className="min-h-13 text-muted">
          {total && <>Costs <strong className="text-text">{money(total)}</strong> at the closing price of {money(closing)} on {day(history.t[i])}. No real money is involved.</>}
        </p>
        <button type="submit" className="button button-primary" disabled={!total}>Add to portfolio</button>
      </form>
    </Dialog>
  );
}
