import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const U = import.meta.env.VITE_SUPABASE_URL;
const K = import.meta.env.VITE_SUPABASE_ANON_KEY;
const S = U && K ? createClient(U, K) : null;

const M = n =>
  "₹ " + Number(n || 0).toLocaleString("en-IN");

function App() {
  const [session, ss] = useState(null);
  const [email, se] = useState("");
  const [pw, sp] = useState("");
  const [mode, sm] = useState("login");
  const [msg, smsg] = useState("");
  const [rows, sr] = useState([]);
  const [parties, setParties] = useState([]);
  const [tab, st] = useState("home");
  const [billItems, setBillItems] = useState([{ item: "", qty: 1, unit: "Nos", rate: 0, gst: 0 }]);

  const [f, sf] = useState({
    date: new Date().toISOString().slice(0, 10),
    party: "",
    mobile: "",
    item: "",
    qty: 1,
    rate: 0,
    amount: 0,
    paid: 0,
    note: ""
  });

  useEffect(() => {
    if (!S) {
      smsg("Supabase URL અને Key તપાસો");
      return;
    }

    S.auth.getSession().then(x => ss(x.data.session));

    const {
      data: { subscription }
    } = S.auth.onAuthStateChange((e, x) => ss(x));

    return () => subscription.unsubscribe();
  }, []);

  const load = async () => {
    if (session) {
      const r = await S.from("accounts_data")
        .select("*")
        .order("created_at", { ascending: false });

      if (r.error) smsg(r.error.message);
      else { sr(r.data || []); setParties((r.data || []).filter(x => x.kind === "party_master")); }
    }
  };

  useEffect(() => {
    load();
  }, [session]);

  async function auth() {
    const r =
      mode === "login"
        ? await S.auth.signInWithPassword({
            email,
            password: pw
          })
        : await S.auth.signUp({
            email,
            password: pw
          });

    smsg(r.error?.message || "Account request complete");
  }

  async function save() {
    if (!f.party.trim()) { smsg("પાર્ટીનું નામ લખો"); return; }
    if (f.mobile && !/^[0-9]{10}$/.test(f.mobile)) { smsg("10 અંકનો મોબાઈલ નંબર લખો"); return; }

    const isBill = tab === "sale" || tab === "purchase";
    const validItems = billItems.filter(i => i.item.trim());
    if (isBill && validItems.length === 0) { smsg("ઓછામાં ઓછી એક વસ્તુ ઉમેરો"); return; }
    if (isBill && validItems.length > 50) { smsg("એક બિલમાં મહત્તમ 50 વસ્તુઓ"); return; }
    const items = validItems.map(i => ({ ...i, qty: Number(i.qty)||0, rate: Number(i.rate)||0, gst: Number(i.gst)||0, taxable: (Number(i.qty)||0)*(Number(i.rate)||0), total: (Number(i.qty)||0)*(Number(i.rate)||0)*(1+(Number(i.gst)||0)/100) }));
    const amount = isBill ? items.reduce((a,i)=>a+i.total,0) : Number(f.amount||0);
    const data = { ...f, items: isBill ? items : [], amount, qty: items.reduce((a,i)=>a+i.qty,0), rate: 0, paid: Number(f.paid||0), item: isBill ? items.map(i=>i.item).join(", ") : f.item };
    const r = await S.from("accounts_data").insert({ user_id: session.user.id, kind: tab === "party" ? "party_master" : tab, data });
    smsg(r.error?.message || "બિલ સફળતાપૂર્વક Save થયું");
    if (!r.error) { sf({ ...f, party:"", mobile:"", item:"", amount:0, paid:0, note:"" }); setBillItems([{item:"",qty:1,unit:"Nos",rate:0,gst:0}]); load(); }
  }

  async function del(id) {
    if (confirm("આ Entry Delete કરવી છે?")) {
      await S.from("accounts_data")
        .delete()
        .eq("id", id);

      load();
    }
  }

  const sum = k =>
    rows
      .filter(x => x.kind === k)
      .reduce((a, x) => a + Number(x.data.amount || 0), 0);

  function whatsapp(x) {
    const d = x.data;
    const phone = String(d.mobile || "").replace(/\D/g, "");

    if (!phone) {
      alert("આ પાર્ટીનો મોબાઈલ નંબર ઉપલબ્ધ નથી");
      return;
    }

    const number =
      phone.length === 10 ? "91" + phone : phone;

    const text =
      `SHREE JALARAM MARBLE\n` +
      `પાર્ટી: ${d.party}\n` +
      `તારીખ: ${d.date}\n` +
      `વસ્તુ: ${d.item || d.note || "-"}\n` +
      `કુલ રકમ: ${M(d.amount)}\n` +
      `જમા: ${M(d.paid)}\n` +
      `બાકી: ${M(d.amount - d.paid)}\n\n` +
      `SHREE JALARAM MARBLE\nSARSA, ANAND`;

    window.open(
      `https://wa.me/${number}?text=${encodeURIComponent(text)}`,
      "_blank"
    );
  }

  function printInvoice(x, format) {
    const d = x.data || {};
    const items = Array.isArray(d.items) ? d.items : [];
    const amount = Number(d.amount || 0);
    const paid = Number(d.paid || 0);
    const balance = amount - paid;
    const date = d.date || new Date().toLocaleDateString("en-IN");
    const itemRows = items.length
      ? items.map((it, i) => `<tr><td>${i + 1}</td><td>${it.name || it.item || it.productName || "-"}</td><td>${it.qty || it.quantity || 1}</td><td>${Number(it.rate || it.price || 0).toFixed(2)}</td><td>${Number(it.total || it.amount || 0).toFixed(2)}</td></tr>`).join("")
      : `<tr><td>1</td><td>${d.item || d.note || "Bill amount"}</td><td>${d.qty || 1}</td><td>${amount.toFixed(2)}</td><td>${amount.toFixed(2)}</td></tr>`;
    const thermal = format === "58mm";
    const w = window.open("", "_blank");
    if (!w) { alert("Print window blocked. Browser popup allow કરો."); return; }
    w.document.write(`<!doctype html><html><head><title>SHREE JALARAM MARBLE Bill</title>
      <style>
      @page { size: ${thermal ? "58mm auto" : "A5 portrait"}; margin: ${thermal ? "3mm" : "8mm"}; }
      *{box-sizing:border-box} body{font-family:Arial,sans-serif;color:#111;margin:0;width:${thermal ? "52mm" : "100%"};font-size:${thermal ? "9px" : "11px"}}
      h2{text-align:center;font-size:${thermal ? "14px" : "18px"};margin:4px 0} .center{text-align:center} .line{border-top:1px dashed #333;margin:7px 0}
      .meta{display:flex;justify-content:space-between;gap:4px;margin:3px 0;flex-wrap:wrap}
      table{width:100%;border-collapse:collapse;margin:8px 0;font-size:inherit} th,td{padding:4px 2px;text-align:left;border-bottom:1px dotted #999;vertical-align:top} th:last-child,td:last-child{text-align:right}
      .totals{margin-top:8px}.totals div{display:flex;justify-content:space-between;padding:3px 0}.grand{font-weight:bold;border-top:1px solid #222;padding-top:5px!important}
      .terms{margin-top:8px;font-size:inherit} .hide-print{margin:10px 0;padding:6px 12px}
      @media print{.hide-print{display:none}}
      </style></head><body>
      <h2>SHREE JALARAM MARBLE</h2><div class="center">SARSA, ANAND, GUJARAT</div><div class="center">Ph.No.: 9265024311</div>
      <div class="line"></div><div class="center"><b>${thermal ? "SALE BILL" : "TAX INVOICE"}</b></div>
      <div class="meta"><span>Party: ${d.party || "-"}</span><span>Date: ${date}</span></div>
      <div class="meta"><span>Mobile: ${d.mobile || "-"}</span><span>Bill No.: ${x.id || "-"}</span></div>
      <div class="line"></div><table><thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>Amt</th></tr></thead><tbody>${itemRows}</tbody></table>
      <div class="line"></div><div class="totals"><div><span>Sub Total</span><span>₹ ${amount.toFixed(2)}</span></div>
      <div><span>Discount</span><span>₹ 0.00</span></div><div><span>GST</span><span>Included / as entered</span></div>
      <div class="grand"><span>Total</span><span>₹ ${amount.toFixed(2)}</span></div><div><span>Received</span><span>₹ ${paid.toFixed(2)}</span></div>
      <div><span>Balance</span><span>₹ ${balance.toFixed(2)}</span></div></div>
      <div class="line"></div><div class="terms">Thank you for shopping with us!<br/>SHREE JALARAM MARBLE</div>
      <button class="hide-print" onclick="window.print()">Print / Save PDF</button></body></html>`);
    w.document.close();
  }

  function actions(x) {
    return (
      <>
        <button onClick={() => whatsapp(x)}>
          WhatsApp
        </button>

        <button onClick={() => printInvoice(x, "A5")}>
          Print A5 GST
        </button>
        <button onClick={() => printInvoice(x, "58mm")}>
          Thermal 58mm
        </button>

        <button onClick={() => del(x.id)}>
          Delete
        </button>
      </>
    );
  }

  if (!session)
    return (
      <section className="login">
        <h1>SHREE JALARAM MARBLE</h1>
        <h3>સરળ Cloud Accounting</h3>

        <input
          placeholder="Email"
          value={email}
          onChange={e => se(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          value={pw}
          onChange={e => sp(e.target.value)}
        />

        <button onClick={auth}>
          {mode === "login" ? "Login" : "Create Account"}
        </button>

        <p
          onClick={() =>
            sm(mode === "login" ? "signup" : "login")
          }
        >
          {mode === "login"
            ? "નવું Account બનાવો"
            : "Login પર પાછા"}
        </p>

        <small>{msg}</small>
      </section>
    );

  return (
    <>
      <header>
        <h2>SHREE JALARAM MARBLE</h2>
        <button onClick={() => S.auth.signOut()}>
          Logout
        </button>
      </header>

      <nav>
        {[
          ["home", "Dashboard"],
          ["sale", "વેચાણ"],
          ["purchase", "ખરીદી"],
          ["party", "પાર્ટી માસ્ટર"],
          ["product", "સ્ટોક"],
          ["expense", "ખર્ચ"],
          ["report", "રિપોર્ટ"]
        ].map(([k, t]) => (
          <button
            className={tab === k ? "sel" : ""}
            onClick={() => st(k)}
          >
            {t}
          </button>
        ))}
      </nav>

      <main>
        {tab === "home" || tab === "report" ? (
          <>
            <h2>હિસાબ સારાંશ</h2>

            <div className="cards">
              {[
                ["વેચાણ", sum("sale")],
                ["ખરીદી", sum("purchase")],
                ["ખર્ચ", sum("expense")],
                [
                  "બાકી",
                  rows.reduce(
                    (a, x) =>
                      a +
                      (x.kind === "sale"
                        ? 1
                        : x.kind === "purchase"
                        ? -1
                        : 0) *
                        (x.data.amount - x.data.paid),
                    0
                  )
                ]
              ].map(([t, n]) => (
                <article>
                  {t}
                  <strong>{M(n)}</strong>
                </article>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>
              {({
                sale: "વેચાણ બિલ",
                purchase: "ખરીદી બિલ",
                party: "પાર્ટી માસ્ટર નોંધ",
                product: "સ્ટોક નોંધ",
                expense: "ખર્ચ નોંધ"
              })[tab]}
            </h2>

            <div className="form">
              <label>
                તારીખ
                <input
                  type="date"
                  value={f.date}
                  onChange={e =>
                    sf({ ...f, date: e.target.value })
                  }
                />
              </label>

              {tab !== "party" && <label>
                અગાઉની પાર્ટી પસંદ કરો
                <select value="" onChange={e => {
                  const p = parties.find(x => x.data.party === e.target.value);
                  if (p) sf({ ...f, party: p.data.party, mobile: p.data.mobile || "" });
                }}>
                  <option value="">પાર્ટી પસંદ કરો...</option>
                  {parties.map(p => <option value={p.data.party}>{p.data.party} - {p.data.mobile}</option>)}
                </select>
              </label>}
              <label>
                પાર્ટી / નામ
                <input value={f.party} onChange={e => sf({ ...f, party: e.target.value })}/>
              </label>

              <label>
                મોબાઈલ નંબર
                <input
                  type="tel"
                  maxLength="10"
                  placeholder="10 અંકનો મોબાઈલ"
                  value={f.mobile}
                  onChange={e =>
                    sf({ ...f, mobile: e.target.value })
                  }
                />
              </label>

              {(tab === "sale" || tab === "purchase") && (
                <div className="bill-items">
                  <div className="bill-head"><h3>વસ્તુઓ / Items ({billItems.length}/50)</h3><button type="button" onClick={() => billItems.length < 50 && setBillItems([...billItems,{item:"",qty:1,unit:"Nos",rate:0,gst:0}])} disabled={billItems.length>=50}>+ Add Item</button></div>
                  <div className="table"><table><thead><tr><th>No.</th><th>Item Name</th><th>Qty</th><th>Unit</th><th>Rate ₹</th><th>GST %</th><th>Amount ₹</th><th></th></tr></thead><tbody>
                    {billItems.map((it,idx)=><tr key={idx}><td>{idx+1}</td><td><input className="cell-input item-name" value={it.item} placeholder="Tile / Marble / Item" onChange={e=>setBillItems(billItems.map((x,j)=>j===idx?{...x,item:e.target.value}:x))}/></td><td><input className="cell-input" type="number" min="0" value={it.qty} onChange={e=>setBillItems(billItems.map((x,j)=>j===idx?{...x,qty:e.target.value}:x))}/></td><td><select className="cell-input" value={it.unit} onChange={e=>setBillItems(billItems.map((x,j)=>j===idx?{...x,unit:e.target.value}:x))}><option>Nos</option><option>Sq.Ft</option><option>Box</option><option>Meter</option><option>Kg</option><option>Ton</option></select></td><td><input className="cell-input" type="number" min="0" value={it.rate} onChange={e=>setBillItems(billItems.map((x,j)=>j===idx?{...x,rate:e.target.value}:x))}/></td><td><select className="cell-input" value={it.gst} onChange={e=>setBillItems(billItems.map((x,j)=>j===idx?{...x,gst:e.target.value}:x))} onKeyDown={e=>{if(e.key==="Tab"&&!e.shiftKey&&idx===billItems.length-1&&billItems.length<50){e.preventDefault();setBillItems([...billItems,{item:"",qty:1,unit:"Nos",rate:0,gst:0}]);setTimeout(()=>document.querySelectorAll(".item-name").item(billItems.length)?.focus(),0);}}}><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></td><td>{M(Number(it.qty||0)*Number(it.rate||0)*(1+Number(it.gst||0)/100))}</td><td><button type="button" className="del" onClick={()=>setBillItems(billItems.length>1?billItems.filter((_,j)=>j!==idx):[{item:"",qty:1,unit:"Nos",rate:0,gst:0}])}>×</button></td></tr>)}
                  </tbody></table></div>
                  <div className="bill-total"><span>કુલ બિલ રકમ / Grand Total</span><strong>{M(billItems.reduce((a,i)=>a+Number(i.qty||0)*Number(i.rate||0)*(1+Number(i.gst||0)/100),0))}</strong></div>
                </div>
              )}
              {! ["sale", "purchase", "party", "expense"].includes(tab) && <label>વસ્તુ<input value={f.item} onChange={e=>sf({...f,item:e.target.value})}/></label>}

              {!(tab === "sale" || tab === "purchase") && <label>રકમ<input type="number" value={f.amount} onChange={e => sf({ ...f, amount: e.target.value })}/></label>}

              <label>
                જમા / Paid
                <input
                  type="number"
                  value={f.paid}
                  onChange={e =>
                    sf({ ...f, paid: e.target.value })
                  }
                />
              </label>

              <label>
                નોંધ
                <input
                  value={f.note}
                  onChange={e =>
                    sf({ ...f, note: e.target.value })
                  }
                />
              </label>
            </div>

            <p>
              <b>
                કુલ:{" "}
                {M(
                  ["party", "expense", "party_master"].includes(tab)
                    ? f.amount
                    : f.qty * f.rate
                )}
              </b>
            </p>

            <button onClick={save}>
              Save Entry
            </button>
          </>
        )}

        {tab === "party" && <><h3>Saved Party Master</h3><div className="table"><table><thead><tr><th>પાર્ટી</th><th>મોબાઈલ</th><th>WhatsApp</th></tr></thead><tbody>{parties.map(p => <tr><td>{p.data.party}</td><td>{p.data.mobile}</td><td><button onClick={() => { const phone=String(p.data.mobile||"").replace(/\\D/g,""); if(!phone){alert("મોબાઈલ નંબર નથી");return;} window.open(`https://wa.me/${phone.length===10?"91"+phone:phone}?text=${encodeURIComponent("નમસ્તે "+p.data.party+" - SHREE JALARAM MARBLE તરફથી સંપર્ક.")}`,"_blank"); }}>WhatsApp</button></td></tr>)}</tbody></table></div></>}
        <h3>Entries</h3>

        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Date</th>
                <th>Party</th>
                <th>Mobile</th>
                <th>વસ્તુ/નોંધ</th>
                <th>રકમ</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {rows
                .filter(
                  x =>
                    tab === "home" ||
                    tab === "report" ||
                    x.kind === tab
                )
                .map(x => (
                  <tr>
                    <td>{x.kind}</td>
                    <td>{x.data.date}</td>
                    <td>{x.data.party}</td>
                    <td>{x.data.mobile}</td>
                    <td>
                      {x.data.item || x.data.note}
                    </td>
                    <td>{M(x.data.amount)}</td>
                    <td>{M(x.data.paid)}</td>
                    <td>
                      {M(x.data.amount - x.data.paid)}
                    </td>
                    <td>{actions(x)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <p className="msg">{msg}</p>

        <footer>
          SHREE JALARAM MARBLE • SARSA, ANAND
        </footer>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);