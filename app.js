const S = window.Squadro;
const STORAGE_KEY = "squadrohelper";
const DOTS = { 1: "ps-dot--lime", 2: "ps-dot--orange" };
const MARK_NAME = { v: "Orange piece going down", "^": "Orange piece coming back up", ">": "Lime piece going right", "<": "Lime piece coming back left" };
const MARK_CLASSES = { v: ["orange", "down"], "^": ["orange", "up"], ">": ["lime", "rightward"], "<": ["lime", "leftward"] };

const container = document.querySelector(".ps-container");
const statusEl = document.getElementById("status");
const hintEl = document.getElementById("hint");
const undoEl = document.getElementById("undo");
const turnEl = document.getElementById("switch-turn");
const editEl = document.getElementById("edit");
const clearEl = document.getElementById("clear");
const boardEl = document.querySelector(".board");
const cells = Array.from(document.querySelectorAll(".board .row"), (row) => Array.from(row.children));

let pickedPiece = null; // the piece picked up while the board is being edited
let scores = null;  // MinnieMax's scored moves for the board shown, once they're in

/* ---------- the position ---------- */

/** What the board shows: the game, or the board being edited. */
const shown = (minnie) => (minnie.editing ? { state: S.boardOf(minnie.editing.state.places), player: minnie.editing.player } : minnie.getState());

/* ---------- drawing ---------- */

function render(minnie) {
  const { state, player } = shown(minnie);
  const drawn = !minnie.editing && minnie.isDrawByRepetition(); // the same position came up a third time
  const over = S.isGameOver({ state }) || drawn;
  const aiTurn = minnie.isAiTurn(); // MinnieMax is choosing its own move
  const best = !minnie.editing && !over && scores ? scores[0].move : null;
  // Editing: the picked piece, and the squares of its lane it could go to.
  const picked = minnie.editing && pickedPiece;
  const pickedAt = picked ? S.cellOf(picked.player, picked.k, minnie.editing.state.places[picked.player][picked.k]) : null;
  const lane = new Set(picked ? S.laneOf(picked.player, picked.k).map(([r, c]) => r + "," + c) : []);

  const last = minnie.editing ? null : S.lastMove(minnie.history);
  const isAt = (at, r, c) => !!at && at[0] === r && at[1] === c;

  cells.forEach((row, r) => row.forEach((el, c) => {
    if (el.tagName !== "BUTTON") return; // a corner, where nothing goes
    const mark = state[r][c];
    el.classList.remove("orange", "lime", "up", "down", "leftward", "rightward");
    if (MARK_CLASSES[mark]) el.classList.add(...MARK_CLASSES[mark]);
    const isPicked = !!pickedAt && pickedAt[0] === r && pickedAt[1] === c;
    el.classList.toggle("suggested", !!best && best.ri === r && best.ci === c);
    el.classList.toggle("is-picked", isPicked);
    el.classList.toggle("target", lane.has(r + "," + c) && !isPicked && !MARK_CLASSES[mark]);
    const cameFrom = !!last && isAt(last.from, r, c), wentTo = !!last && isAt(last.to, r, c);
    el.classList.toggle("last", cameFrom || wentTo);
    let label = `${MARK_NAME[mark] || "Empty"}, row ${r + 1}, column ${c + 1}`;
    if (isPicked) label += ", picked: tap to turn it around";
    else if (minnie.editing && lane.has(r + "," + c) && !MARK_CLASSES[mark]) label += ", move it here";
    if (el.classList.contains("suggested")) label += ", best move";
    if (cameFrom || wentTo) label += `, last move: ${wentTo ? "to" : "from"} here`;
    el.setAttribute("aria-label", label);
  }));

  container.classList.toggle("ai-turn", aiTurn);
  boardEl.classList.toggle("editing", !!minnie.editing);

  statusEl.classList.toggle("is-over", over);
  if (drawn) statusEl.textContent = "A draw: the same position came up three times.";
  else if (over) statusEl.textContent = `${S.NAMES[S.winnerOf(state)]} wins!`;
  else statusEl.innerHTML = `<span class="ps-dot ${DOTS[player]}"></span>${S.NAMES[player]} to move`;

  hintEl.textContent = hintText(minnie, player, over, aiTurn);
  undoEl.disabled = !minnie.canUndo();
  turnEl.textContent = S.NAMES[3 - player] + "'s turn instead";
  turnEl.disabled = aiTurn;
  editEl.textContent = minnie.editing ? "Done" : "Edit board";
  editEl.disabled = aiTurn;
  editEl.classList.toggle("ps-btn--primary", !!minnie.editing);
  clearEl.hidden = !minnie.editing;
}

function hintText(minnie, player, over, aiTurn) {
  if (minnie.editing) {
    return pickedPiece
      ? "Tap a square on its lane to move it there, or the piece again to turn it around. Tap Done when the board matches yours."
      : "Tap a piece, then a square on its lane to move it there. Tap Done when the board matches yours.";
  }
  if (over) return "Undo a move, edit the board or start a new game.";
  if (aiTurn) return `MinnieMax is choosing ${S.NAMES[player]}'s move…`;
  if (!minnie.shouldShowBestMove()) return "Your move: tap one of your pieces to move it.";
  if (!scores) return "Thinking…";
  const { depth } = scores[0];
  const { outcome } = MinnieMax.readScore(scores[0], S.WIN);
  if (outcome === "win") return `${S.NAMES[player]} can force a win: move the highlighted piece.`;
  if (outcome === "lose") return `${S.NAMES[3 - player]} can force a win from here. The highlighted piece holds out longest.`;
  return `Best move, looking ${depth === 1 ? "1 move" : `${depth} moves`} ahead: the highlighted piece.`;
}

/* ---------- thinking ---------- */

function think(minnie) {
  scores = null;
  render(minnie);
  minnie.getSuggestions().then((moves) => {
    if (!moves) return; // nothing to show, or the board has changed since
    scores = moves;
    render(minnie);
  });
}

/* ---------- moves and tools ---------- */

/** A tap while playing: move that piece, if it's one of the pieces of the player to move. */
function tap(minnie, ri, ci) {
  const { state, player } = minnie.getState();
  if (S.isGameOver({ state }) || minnie.isDrawByRepetition() || minnie.isAiTurn()) return;
  if (!S.getMoves({ state, player }).some((m) => m.ri === ri && m.ci === ci)) return; // not a piece of theirs, or one already home
  const next = S.getNextState({ state, player, move: { ri, ci } });
  minnie.pushState(next.state, next.player); // onChange thinks about the new board
}

/** A tap while editing: pick a piece, then put it on a square of its lane. */
function editTap(minnie, r, c) {
  const { places } = minnie.editing.state, picked = pickedPiece;
  if (picked) {
    const next = S.placePiece(places, picked.player, picked.k, r, c);
    if (next) {
      minnie.editing.state.places = next;
      return render(minnie);
    }
  }
  pickedPiece = S.pieceAt(places, r, c);
  render(minnie);
}

function startEditing(minnie) {
  pickedPiece = null;
  minnie.startEditing({ places: S.placesOf(minnie.getState().state) || S.startPlaces() });
}

/** Keep the edited board as a new step, so Undo brings back the old one. */
function stopEditing(minnie) {
  minnie.stopEditing(shown(minnie).state);
}

new MinnieMax({
  el: document.querySelector(".minniemax"),
  localStorageKey: STORAGE_KEY,
  ...S.config, // the rules, and isValidState: a save from an older or broken copy keeps only the steps that make sense
  onChange: ({ minnie }) => think(minnie),
  onReady: ({ minnie }) => {
    boardEl.addEventListener("click", (e) => {
      const el = e.target.closest(".row > button");
      if (!el) return;
      const r = cells.findIndex((row) => row.includes(el));
      const c = cells[r].indexOf(el);
      if (minnie.editing) editTap(minnie, r, c);
      else tap(minnie, r, c);
    });
    undoEl.addEventListener("click", () => minnie.undo());
    turnEl.addEventListener("click", () => minnie.switchTurn());
    editEl.addEventListener("click", () => (minnie.editing ? stopEditing(minnie) : startEditing(minnie)));
    clearEl.addEventListener("click", () => {
      if (!minnie.editing) return;
      minnie.editing.state.places = S.startPlaces();
      pickedPiece = null;
      render(minnie);
    });
    window.SquadroApp = {
      minnie, tap,
      get scores() { return scores; },
      get editing() { return !!minnie.editing; },
    };
  },
});
