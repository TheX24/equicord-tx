/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import definePlugin from "@utils/types";
import { ChannelStore, FluxDispatcher } from "@webpack/common";

// Discord resets a forum's post list to the top every time you leave the channel.
// This remembers where you were per forum and scrolls back there on return.

interface SavedPos {
    top: number;
    // Post that was at the top of the viewport, and how far below the scroller's top edge it sat.
    // Used to correct the pixel offset when new posts have shifted the list.
    anchorId?: string;
    anchorOffset?: number;
}

const ITEM_PREFIX = "forum-channel-list-";
const saved = new Map<string, SavedPos>();
const seenScrollers = new WeakMap<Element, string>();
let restoring: AbortController | null = null;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function findScroller(forumId: string): HTMLElement | null {
    let el = document.querySelector(`[data-list-item-id^="${ITEM_PREFIX}${forumId}___"]`)?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    return el;
}

function forumIdOf(scroller: Element): string | null {
    const cached = seenScrollers.get(scroller);
    if (cached) return cached;

    const item = scroller.querySelector(`[data-list-item-id^="${ITEM_PREFIX}"]`)?.getAttribute("data-list-item-id");
    const id = item?.slice(ITEM_PREFIX.length).split("___")[0];
    if (!id) return null;

    seenScrollers.set(scroller, id);
    return id;
}

// DOM order isn't visual order (the virtualized list keeps some cards mounted far off-screen),
// so pick by actual position: the card closest to the top edge that's still at least partly in view.
function topVisiblePost(scroller: HTMLElement, forumId: string): Partial<SavedPos> {
    const scrollerTop = scroller.getBoundingClientRect().top;
    let best: Partial<SavedPos> = {};

    for (const el of scroller.querySelectorAll(`[data-list-item-id^="${ITEM_PREFIX}${forumId}___"]`)) {
        const id = el.getAttribute("data-list-item-id")!.split("___")[1];
        if (!/^\d+$/.test(id)) continue; // skip the header row

        const rect = (el.parentElement ?? el).getBoundingClientRect();
        const offset = rect.top - scrollerTop;
        if (offset + rect.height <= 0 || offset >= scroller.clientHeight) continue;
        if (best.anchorOffset === undefined || offset < best.anchorOffset) best = { anchorId: id, anchorOffset: offset };
    }
    return best;
}

function save(el: HTMLElement) {
    const forumId = forumIdOf(el);
    if (forumId) saved.set(forumId, { top: el.scrollTop, ...topVisiblePost(el, forumId) });
}

function onScroll(e: Event) {
    if (restoring) return;
    if (e.target instanceof HTMLElement && e.target.isConnected) save(e.target);
}

// Discord keeps loading and re-sorting posts while you sit still, which fires no scroll event, and the list
// is already unmounted by the time CHANNEL_SELECT reaches us. So snapshot any mounted forum list on a timer.
function saveMountedForums() {
    if (restoring) return;

    // Any card works to find the list; the header row gets virtualized away once you scroll down
    const forumIds = new Set<string>();
    for (const el of document.querySelectorAll(`[data-list-item-id^="${ITEM_PREFIX}"]`))
        forumIds.add(el.getAttribute("data-list-item-id")!.slice(ITEM_PREFIX.length).split("___")[0]);

    for (const forumId of forumIds) {
        const scroller = findScroller(forumId);
        if (scroller) save(scroller);
    }
}

async function restore(forumId: string) {
    const pos = saved.get(forumId);
    if (!pos || pos.top <= 0) return;

    restoring?.abort();
    const ctrl = restoring = new AbortController();

    try {
        // Wait for the forum list to mount
        let scroller: HTMLElement | null = null;
        for (let i = 0; i < 40 && !scroller; i++) {
            await sleep(75);
            if (ctrl.signal.aborted) return;
            scroller = findScroller(forumId);
        }
        // Same element as before means the list never unmounted (e.g. a post was opened), so leave it
        if (!scroller || seenScrollers.has(scroller)) return;

        // Let the user take over at any point
        const cancel = () => ctrl.abort();
        for (const ev of ["wheel", "mousedown", "keydown", "touchstart"]) scroller.addEventListener(ev, cancel, { once: true, signal: ctrl.signal });

        // Posts beyond what's loaded only load when the list hits the bottom, so keep nudging it there
        let stalled = 0;
        while (scroller.scrollHeight - scroller.clientHeight < pos.top && stalled < 4) {
            const before = scroller.scrollHeight;
            scroller.scrollTop = scroller.scrollHeight;
            await sleep(500);
            if (ctrl.signal.aborted || !scroller.isConnected) return;
            stalled = scroller.scrollHeight > before ? 0 : stalled + 1;
        }

        scroller.scrollTop = pos.top;
        await sleep(50);

        if (pos.anchorId) {
            // The cached post list isn't always identical after a remount, so the anchor post can land a few
            // screens away from the saved pixel offset. The list is virtualized, so walk outwards until it renders.
            const selector = `[data-list-item-id="${ITEM_PREFIX}${forumId}___${pos.anchorId}"]`;
            const step = scroller.clientHeight * 0.8;
            for (let i = 1; i <= 25; i++) {
                if (ctrl.signal.aborted) return;

                const anchor = scroller.querySelector(selector);
                const card = anchor?.parentElement ?? anchor;
                if (card) {
                    const offset = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
                    scroller.scrollTop += offset - pos.anchorOffset!;
                    break;
                }

                // 0, -1, +1, -2, +2, ... screens from the saved offset
                const dir = i % 2 ? -1 : 1;
                scroller.scrollTop = pos.top + dir * Math.ceil(i / 2) * step;
                await sleep(40);
                if (i === 25) scroller.scrollTop = pos.top;
            }
        }
    } finally {
        if (restoring === ctrl) restoring = null;
        const scroller = findScroller(forumId);
        if (scroller) save(scroller);
    }
}

function onChannelSelect({ channelId }: { channelId?: string; }) {
    if (!channelId || !ChannelStore.getChannel(channelId)?.isForumChannel()) return;
    restore(channelId);
}

export default definePlugin({
    name: "ForumScrollMemory",
    description: "Remembers where you scrolled to in each forum channel and returns there when you come back.",
    authors: [{ name: "TX24", id: 0n }],
    snapshotTimer: 0 as ReturnType<typeof setInterval> | 0,

    start() {
        document.addEventListener("scroll", onScroll, { capture: true, passive: true });
        FluxDispatcher.subscribe("CHANNEL_SELECT", onChannelSelect);
        this.snapshotTimer = setInterval(saveMountedForums, 500);
    },

    stop() {
        clearInterval(this.snapshotTimer);
        document.removeEventListener("scroll", onScroll, { capture: true });
        FluxDispatcher.unsubscribe("CHANNEL_SELECT", onChannelSelect);
        restoring?.abort();
    }
});
