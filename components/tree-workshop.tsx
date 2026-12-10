"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { buyItem, chooseSize, ITEMS, placeItem, PORTRAIT_COINS, removeItem, SHOP, slotsFor, TREES, type Item, type Save, type TreeSize } from "@/lib/game";
import { writeSave } from "@/lib/browser-save";
import { FestiveIcon } from "./festive-icon";
import { createTreeWorld } from "./tree-world";

export default function TreeWorkshop({ save, back }: { save: Save; back: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createTreeWorld> | null>(null);
  const [selection, setSelection] = useState<Item>("ruby");
  const [slotId, setSlotId] = useState("");
  const [source, setSource] = useState("");
  const [lit, setLit] = useState(false);
  const [ready, setReady] = useState(false);
  const [previews, setPreviews] = useState<Partial<Record<Item, string>>>({});
  const [sceneError, setSceneError] = useState("");
  const [note, setNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const [postcard, setPostcard] = useState<{ file: File; save: Save }>();
  const slots = useMemo(() => slotsFor(save.size).filter((slot) => slot.type === SHOP[selection].type), [save.size, selection]);
  const selectedSlot = slots.find((slot) => slot.id === slotId) ?? slots.find((slot) => !save.layout[slot.id]) ?? slots[0];
  const sources = slots.filter(({ id }) => save.layout[id] === selection && id !== selectedSlot.id);
  const used = Object.values(save.layout).filter((item) => item === selection).length;
  const available = (save.inventory[selection] ?? 0) - used;

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    const frame = requestAnimationFrame(() => {
      try {
        const view = createTreeWorld(node, setSlotId);
        world.current = view;
        observer = new ResizeObserver(() => view.resize());
        observer.observe(node);
        setReady(true);
        void view.previews().then((images) => {
          if (active) setPreviews(images);
        }).catch((cause: unknown) => {
          if (active) console.warn("Ornament previews couldn't be rendered", cause);
        });
      } catch (cause) {
        console.error("Workshop renderer couldn't start", cause);
        setSceneError("WebGL could not start. You can still edit the layout, but preview and export need WebGL.");
      }
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      world.current?.dispose();
      world.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) world.current?.update(save, slots.map(({ id }) => id), lit);
  }, [ready, save, slots, lit]);

  function select(item: Item) {
    setSelection(item);
    setSlotId("");
    setSource("");
    setLit(false);
    setNote("");
  }

  function edit(update: (value: Save) => Save, message: string) {
    setLit(false);
    writeSave(update);
    setNote(message);
  }

  async function lightUp() {
    const view = world.current;
    if (!view) return;
    setLit(true);
    setExporting(true);
    setNote("");
    try {
      view.update(save, [], true);
      view.frame();
      const image = await view.screenshot();
      setPostcard({ file: new File([image], "reindeer-rush-tree.png", { type: "image/png" }), save });
      setNote("Your tree postcard is ready.");
    } catch {
      setNote("The postcard couldn't be created. Try again.");
    } finally {
      setExporting(false);
    }
  }

  const file = lit && postcard?.save === save ? postcard.file : null;
  const canShare = file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }

  return (
    <main className="workshop">
      <div className="mode-header">
        <div><p className="kicker">Build what you earned</p><h1>Tree Workshop</h1></div>
        <button className="button quiet" onClick={back}>Back to the lodge</button>
      </div>
      <div className="workshop-grid">
        <section className="panel decorate" aria-label="Tree shop">
          <div className="split"><h2>Your workshop</h2><span className="coin-pill"><FestiveIcon glyph="coin" /> {save.coins} <span className="wallet-label">Gingerbread Coins</span></span></div>
          <fieldset>
            <legend>Tree size</legend>
            <div className="sizes">
              {(Object.keys(TREES) as TreeSize[]).map((size) => {
                const tree = TREES[size];
                const owned = save.ownedSizes.includes(size);
                return <button key={size} className="size-option" aria-pressed={save.size === size}
                  disabled={!owned && save.coins < tree.price}
                  onClick={() => { setSlotId(""); edit((value) => chooseSize(value, size), `${tree.name} tree selected.`); }}>
                  <strong>{tree.name}</strong><small>{tree.slots} branches{!owned ? ` · ${tree.price} coins` : ""}</small>
                  <small>{size === "small" ? "Classic height" : size === "medium" ? "Taller" : "Tallest"}</small>
                </button>;
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend>Decorations</legend>
            <div className="shop-items">
              {ITEMS.map((item) => <button key={item} type="button" aria-pressed={selection === item} onClick={() => select(item)}>
                <span className="item-icon">{previews[item] &&
                  <Image src={previews[item]} alt="" width={58} height={58} unoptimized />}</span>
                <span>{SHOP[item].name}</span><small>{save.inventory[item] ?? 0} owned</small>
              </button>)}
            </div>
          </fieldset>
          <div className="edit-area">
            <div className="split"><strong>{SHOP[selection].name}</strong>
              {SHOP[selection].price !== null && <button className="button quiet compact"
                disabled={save.coins < SHOP[selection].price!} onClick={() => edit((value) => buyItem(value, selection), `${SHOP[selection].name} purchased.`)}>
                Buy for {SHOP[selection].price}
              </button>}
            </div>
            <label className="field">Position
              <select value={selectedSlot.id} onChange={(event) => { setSlotId(event.target.value); setSource(""); }}>
                {slots.map(({ id, label }) => <option key={id} value={id}>{label}{save.layout[id] ? ` · ${SHOP[save.layout[id]!].name}` : ""}</option>)}
              </select>
            </label>
            {sources.length > 0 && <label className="field">Move from
              <select value={sources.some(({ id }) => id === source) ? source : ""} onChange={(event) => setSource(event.target.value)}>
                <option value="">Use an unplaced decoration</option>
                {sources.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>}
            <div className="row">
              <button className="button primary compact" disabled={(!source && available <= 0) || save.layout[selectedSlot.id] === selection}
                onClick={() => {
                  edit((value) => placeItem(value, selection, selectedSlot.id, source || undefined), `${SHOP[selection].name} placed.`);
                  setSource("");
                }}>{source ? "Move decoration" : "Place decoration"}</button>
              <button className="button quiet compact" disabled={!save.layout[selectedSlot.id]}
                onClick={() => edit((value) => removeItem(value, selectedSlot.id), "Decoration removed.")}>Remove</button>
            </div>
            <p role="status" className="shop-note">{note || (save.profile.avatar === "snowman"
              ? "Spend Gingerbread Coins on a taller tree or more decorations."
              : `Pick up ${PORTRAIT_COINS} Gingerbread Coins in one race to put your avatar beside your tree.`)}</p>
          </div>
        </section>
        <section className="workshop-preview" aria-label="Tree preview and postcard">
          <div className="tree-frame">
            <canvas ref={canvas} className="tree-canvas" aria-label="Your decorated 3D Christmas tree in a Christmas cottage" />
            <p className="preview-stamp">{lit ? "Reindeer Rush · Christmas 2026" : "Drag to orbit · Tap a snap point"}</p>
            {sceneError && <p className="canvas-message" role="alert">{sceneError}</p>}
          </div>
          <div className="postcard-actions">
            <button className="button primary" onClick={lightUp} disabled={!ready || exporting}>Light It Up</button>
            {file && <button className="button secondary" onClick={download}>Download PNG</button>}
            {canShare && <button className="button secondary" onClick={() => {
              void navigator.share({ files: [file], title: "My Reindeer Rush tree" }).catch(() => {});
            }}>Share postcard</button>}
          </div>
        </section>
      </div>
    </main>
  );
}
