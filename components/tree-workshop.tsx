"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { buyItem, canBuyItem, chooseSize, looseDecorations, placeItem, removeItem, SHOP, SHOP_GROUPS, slotsFor, TREES, type Item, type Save, type TreeSize } from "@/lib/game";
import { writeSave } from "@/lib/browser-save";
import { hearthSound } from "@/lib/hearth-sound";
import { FestiveIcon } from "./festive-icon";
import { createTreeWorld } from "./tree-world";

export default function TreeWorkshop({ save, back }: { save: Save; back: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shop = useRef<HTMLElement>(null);
  const stage = useRef<HTMLElement>(null);
  const world = useRef<ReturnType<typeof createTreeWorld> | null>(null);
  const hearth = useRef<ReturnType<typeof hearthSound> | null>(null);
  const [fireOn, setFireOn] = useState(false);
  const [selection, setSelection] = useState<Item | null>(null);
  const [slotId, setSlotId] = useState("");
  const [source, setSource] = useState("");
  const [lit, setLit] = useState(false);
  const [ready, setReady] = useState(false);
  const [previews, setPreviews] = useState<Partial<Record<Item, string>>>({});
  const [sceneError, setSceneError] = useState("");
  const [note, setNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const [postcard, setPostcard] = useState<{ file: File; save: Save }>();
  const [animation, setAnimation] = useState<{ file: File; save: Save }>();
  const name = save.profile.name.trim() || "Snow Racer";
  const title = `${name}'s Christmas Tree`;
  const filename = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "snow-racer"}-christmas-tree`;
  const slots = useMemo(() => selection ? slotsFor(save.size).filter((slot) => slot.type === SHOP[selection].type) : [], [save.size, selection]);
  const selectedSlot = slots.find((slot) => slot.id === slotId);
  const sources = slots.filter(({ id }) => save.layout[id] === selection && id !== slotId);
  const available = selection ? looseDecorations(save, selection) : 0;
  const onWorldPick = useEffectEvent((target: { item: Item } | { slot: string }) => {
    if (exporting) return;
    if ("item" in target) {
      select(target.item);
      setNote(`Pick a spot for the ${SHOP[target.item].name.toLowerCase()}.`);
    } else if (selection && slots.some(({ id }) => id === target.slot)) {
      setSlotId(target.slot);
      if (save.layout[target.slot] !== selection && (available > 0 || (source && source !== target.slot))) {
        putDecoration(selection, target.slot);
      }
    }
  });

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    const frame = requestAnimationFrame(() => {
      try {
        const view = createTreeWorld(node, (target) => onWorldPick(target));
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
      hearth.current?.dispose();
      hearth.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) world.current?.update(save, slots.map(({ id }) => id), lit);
  }, [ready, save, slots, lit]);

  function select(item: Item) {
    if (exporting) return;
    setSelection(item);
    setSlotId("");
    setSource("");
    setLit(false);
    setNote("");
  }

  function edit(update: (value: Save) => Save, message: string) {
    if (exporting) return;
    setLit(false);
    writeSave(update);
    setNote(message);
  }

  function putDecoration(item: Item, slot: string) {
    if (exporting || (available === 0 && !source)) return;
    edit((value) => placeItem(value, item, slot, source || undefined), `${SHOP[item].name} placed.`);
    setSource("");
  }

  function fireSound(enabled: boolean) {
    try {
      (hearth.current ??= hearthSound(() => setFireOn(false))).set(enabled);
      setFireOn(enabled);
    } catch {
      setFireOn(false);
    }
  }

  async function lightUp() {
    const view = world.current;
    if (!view) return;
    setLit(true);
    if (!hearth.current) fireSound(true);
    setExporting(true);
    setNote("");
    try {
      view.update(save, [], true);
      view.frame();
      const image = await view.screenshot(title);
      setPostcard({ file: new File([image], `${filename}.png`, { type: "image/png" }), save });
      setNote("Your tree postcard is ready.");
    } catch {
      setNote("The postcard couldn't be created. Try again.");
    } finally {
      setExporting(false);
    }
  }

  const file = lit && postcard?.save === save ? postcard.file : null;
  const gif = lit && animation?.save === save ? animation.file : null;
  const shareable = (image: File | null) => image && typeof navigator.canShare === "function" && navigator.canShare({ files: [image] });
  function share(image: File) {
    void navigator.share({ files: [image], title }).catch(() => {});
  }
  function download(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }

  async function exportGif() {
    if (gif) { download(gif); return; }
    const view = world.current;
    if (!view) return;
    setExporting(true);
    setNote("Making your animated postcard…");
    try {
      view.frame();
      const image = new File([await view.gif(title)], `${filename}.gif`, { type: "image/gif" });
      setAnimation({ file: image, save });
      download(image);
      setNote("Your animated postcard is ready.");
    } catch {
      setNote("The animation couldn't be created. Try again.");
    } finally {
      setExporting(false);
    }
  }

  function goTo(section: HTMLElement | null) {
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  }

  return (
    <main className="workshop">
      <div className="mode-header">
        <div><p className="kicker">Build what you earned</p><h1>Tree Workshop</h1></div>
        <button className="button quiet" onClick={back}>Back to the lodge</button>
      </div>
      <div className="workshop-grid">
        <section ref={shop} className="panel decorate" tabIndex={-1} aria-label="Tree shop">
          <div className="split"><h2>Your workshop</h2><span className="coin-pill"><FestiveIcon glyph="coin" /> {save.coins} <span className="wallet-label">Gingerbread Coins</span></span></div>
          <fieldset disabled={exporting}>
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
          <div className="shop-groups" role="group" aria-label="Decorations">
            {SHOP_GROUPS.map((group) => <fieldset key={group.name} disabled={exporting}>
              <legend>{group.name}</legend>
              <p className="game-note">{group.hint}</p>
              <div className="shop-items">{group.items.map((item) => {
                const { name, price } = SHOP[item];
                const loose = looseDecorations(save, item);
                const placed = slotsFor(save.size).filter(({ id }) => save.layout[id] === item);
                return <div className="shop-item" key={item}><button type="button" aria-pressed={selection === item} onClick={() => select(item)}>
                <span className="item-icon">{previews[item] &&
                  <Image src={previews[item]} alt="" width={58} height={58} unoptimized />}</span>
                  <span>{name}</span><small>{price === null ? "Race reward" : `${price} coins`} · {loose} on floor · {placed.length} on tree</small>
                </button><div className="row item-actions">
                  <button type="button" aria-label={`Buy ${name}`} disabled={!canBuyItem(save, item)}
                    onClick={() => { select(item); edit((value) => buyItem(value, item), `${name} is waiting on the floor.`); }}>+</button>
                  <button type="button" aria-label={`Remove ${name}`} disabled={placed.length === 0}
                    onClick={() => {
                      if (selection === item && placed.some(({ id }) => id === slotId)) {
                        edit((value) => removeItem(value, slotId), `${name} returned to the floor.`);
                      } else if (placed.length === 1) {
                        select(item);
                        edit((value) => removeItem(value, placed[0].id), `${name} returned to the floor.`);
                      } else {
                        select(item);
                        setNote(`Choose which ${name.toLowerCase()} to return to the floor.`);
                      }
                    }}>−</button>
                </div></div>;
              })}</div>
            </fieldset>)}
          </div>
          <div className="edit-area">
            {selection && <>
            <strong>{SHOP[selection].name} · {available} on floor</strong>
            <label className="field">Position
              <select value={slotId} onChange={(event) => {
                const target = event.target.value;
                setSlotId(target);
                if (source === target) setSource("");
              }}>
                <option value="">Choose a spot</option>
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
              <button className="button primary compact" disabled={exporting || !selectedSlot || (!source && available <= 0) || save.layout[slotId] === selection}
                onClick={() => putDecoration(selection, slotId)}>{source ? "Move decoration" : "Place decoration"}</button>
              <button className="button quiet compact" disabled={exporting || save.layout[slotId] !== selection}
                onClick={() => edit((value) => removeItem(value, slotId), "Decoration returned to the floor.")}>Return to floor</button>
            </div>
            </>}
            <p role="status" className="shop-note">{note || "Pick a decoration from the floor or shop, then tap a spot on the tree or choose its position."}</p>
            <button type="button" className="button quiet workshop-jump" onClick={() => goTo(stage.current)}>Back to tree preview</button>
          </div>
        </section>
        <section ref={stage} className="workshop-preview" tabIndex={-1} aria-label="Tree preview and postcard">
          <div className="tree-frame">
            <canvas ref={canvas} className="tree-canvas" aria-label="Your decorated 3D Christmas tree in a Christmas cottage" />
            <p className="preview-stamp">{lit ? "Reindeer Rush · Christmas 2026" : "Drag to orbit · Tap an ornament on the floor"}</p>
            {sceneError && <p className="canvas-message" role="alert">{sceneError}</p>}
          </div>
          <div className="postcard-actions">
            <button className="button primary" onClick={lightUp} disabled={!ready || exporting}>Light It Up</button>
            {file && <button className="button secondary" disabled={exporting} onClick={() => download(file)}>Download PNG</button>}
            {lit && <button className="button secondary" disabled={!file || exporting} onClick={exportGif}>Download GIF</button>}
            {file && shareable(file) && <button className="button secondary" disabled={exporting} onClick={() => share(file)}>Share postcard</button>}
            {gif && shareable(gif) && <button className="button secondary" disabled={exporting} onClick={() => share(gif)}>Share GIF</button>}
            <button type="button" className="button quiet" aria-pressed={fireOn} onClick={() => fireSound(!fireOn)}>Fireplace sound</button>
            <button type="button" className="button quiet workshop-jump" onClick={() => goTo(shop.current)}>Edit tree</button>
          </div>
          {exporting && <p className="game-note">Preparing your postcard…</p>}
        </section>
      </div>
    </main>
  );
}
