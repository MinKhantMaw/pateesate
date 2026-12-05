import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Star,
  Undo2,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CounterButton } from "../components/CounterButton";
import { GoalDialog } from "../components/GoalDialog";
import { RoundSettings } from "../components/RoundSettings";
import {
  counterFeedback,
  milestoneFeedback,
  useCounter,
} from "../hooks/useCounter";
import { useWakeLock } from "../hooks/useWakeLock";
import { useChantAudio } from "../hooks/useChantAudio";
import { useApp } from "../store/AppContextValue";
import { availableCategories, sequenceKey } from "../utils/data";
import { defaultCombos } from "../data/defaultCombos";
import { localizeDigits, number } from "../utils/date";
import type {
  Category,
  ChantItem,
  Combo,
  CounterMode,
  SequenceSession,
} from "../types";

export function CounterPage() {
  const { categoryId, itemId = "" } = useParams();
  const store = useApp();
  const { setSettings, storageError } = store;
  const location = useLocation();
  const category = availableCategories(store.categories).find((entry) => entry.id === categoryId);
  const item = category?.items.find((entry) => entry.id === itemId);
  const wake = useWakeLock(store.settings.wakeLock);
  useEffect(() => {
    if (!storageError) setSettings(previous => previous.lastCounterPath === location.pathname ? previous : { ...previous, lastCounterPath: location.pathname });
  }, [location.pathname, setSettings, storageError]);
  if (!category || !item)
    return (
      <main className="page-wrap">
        <p>စိပ်ရန်စာသားကို ရှာမတွေ့ပါ။</p>
        <Link className="back-link" to="/">
          မူလစာမျက်နှာသို့
        </Link>
      </main>
    );
  const mode =
    store.sessionData.modes?.[sequenceKey(category.id, item.group)] ??
    category.mode;
  const setMode = (next: CounterMode) =>
    store.setCounterMode(category.id, item.group, next);
  return mode === "sequence" ? (
    <SequenceScreen
      key={itemId}
      category={category}
      entry={item}
      wake={wake}
      onModeChange={setMode}
    />
  ) : (
    <CounterScreen
      key={itemId}
      category={category}
      item={item}
      wake={wake}
      onModeChange={setMode}
    />
  );
}

export function ComboCounterPage() {
  const { comboId = "" } = useParams();
  const store = useApp();
  const { setSettings, storageError } = store;
  const location = useLocation();
  const combo = store.combos.find((entry) => entry.id === comboId);
  const wake = useWakeLock(store.settings.wakeLock);
  useEffect(() => {
    if (!storageError) setSettings(previous => previous.lastCounterPath === location.pathname ? previous : { ...previous, lastCounterPath: location.pathname });
  }, [location.pathname, setSettings, storageError]);
  const owners = new Map(
    availableCategories(store.categories).flatMap((category) =>
      category.items.map((item) => [item.id, { category, item }] as const),
    ),
  );
  const resolved = combo?.steps.map((step) => owners.get(step.itemId));
  if (!combo || !resolved?.length || resolved.some((entry) => !entry))
    return (
      <main className="page-wrap">
        <p>
          စိပ်ရန်အစီအစဉ် သို့မဟုတ် စာသားကို ရှာမတွေ့ပါ။ အစီအစဉ်ကို ပြင်ဆင်ပါ။
        </p>
        <Link className="back-link" to="/">
          မူလစာမျက်နှာသို့
        </Link>
      </main>
    );
  const entries = resolved as { category: Category; item: ChantItem }[];
  const saved = store.sessionData.sequences[combo.id];
  const index =
    saved && saved.currentIndex < entries.length ? saved.currentIndex : 0;
  const mode = store.sessionData.modes?.[sequenceKey(combo.id)] ?? "sequence";
  const setMode = (next: CounterMode) =>
    store.setCounterMode(combo.id, undefined, next);
  const current = entries[index];
  const changeStep = (nextIndex: number) =>
    store.saveSequence({
      ...(saved ?? {
        categoryId: entries[0].category.id,
        sourceType: "combo",
        sourceId: combo.id,
        entryItemId: entries[0].item.id,
        currentIndex: 0,
        sessionTaps: 0,
        passes: 0,
        target: store.settings.goalRounds,
        beadsPerRound: store.settings.beadsPerRound,
        goalRounds: store.settings.goalRounds,
        undo: [],
      }),
      currentIndex: nextIndex,
      repeatIndex: 0,
    });
  return mode === "sequence" ? (
    <SequenceScreen
      key={combo.id}
      category={entries[0].category}
      entry={entries[0].item}
      combo={combo}
      wake={wake}
      onModeChange={setMode}
    />
  ) : (
    <CounterScreen
      key={`${combo.id}:${index}`}
      category={current.category}
      item={current.item}
      comboName={combo.name}
      nextAudioItem={entries[(index + 1) % entries.length].item}
      onPrevious={() =>
        changeStep((index + entries.length - 1) % entries.length)
      }
      onNext={() => changeStep((index + 1) % entries.length)}
      wake={wake}
      onModeChange={setMode}
    />
  );
}

function ModeSwitch({
  mode,
  onChange,
}: {
  mode: CounterMode;
  onChange: (mode: CounterMode) => void;
}) {
  return (
    <div className="mode-switch" role="group" aria-label="စိပ်မည့်ပုံစံ">
      <button
        type="button"
        aria-pressed={mode === "sequence"}
        onClick={() => onChange("sequence")}
      >
        အစဉ်လိုက်စိပ်မည်
      </button>
      <button
        type="button"
        aria-pressed={mode === "single"}
        onClick={() => onChange("single")}
      >
        တစ်ခုတည်းစိပ်မည်
      </button>
    </div>
  );
}

function ChantText({ text }: { text?: string }) {
  const { settings, setSettings } = useApp();
  if (!text?.trim()) return null;
  const size = settings.chantTextSize;
  const sizes = [18, 20, 24, 28];
  const index = sizes.indexOf(size);
  return (
    <section className="chant-text-card" aria-label="စာသားအပြည့်အစုံ">
      <div className="chant-text-controls">
        <button type="button" title="စာလုံးသေးမည်" aria-label="စာလုံးသေးမည်" disabled={index <= 0} onClick={() => setSettings(previous => ({ ...previous, chantTextSize: sizes[index - 1] }))}>−</button>
        <button type="button" title="စာလုံးကြီးမည်" aria-label="စာလုံးကြီးမည်" disabled={index >= sizes.length - 1} onClick={() => setSettings(previous => ({ ...previous, chantTextSize: sizes[index + 1] }))}>+</button>
      </div>
      <div className="chant-text-content" tabIndex={0} style={{ fontSize: size }}>{localizeDigits(text)}</div>
    </section>
  );
}

function ReadAloud({ audio, mode }: { audio: ReturnType<typeof useChantAudio>; mode: "off" | "manual" | "onTap" }) {
  if (mode === "off") return null;
  return (
    <div className="read-aloud">
      {audio.available && (mode === "manual" || !audio.current.audio) && (
        <button type="button" className="button-outline" onClick={audio.toggle}>
          {audio.playing ? <Pause size={18} /> : <Play size={18} />}
          {audio.playing ? "ခဏရပ်မည်" : "ဖတ်ပြမည်"}
        </button>
      )}
      <p role="status">{audio.message}</p>
    </div>
  );
}

function PinButton({ item }: { item: ChantItem }) {
  const { settings, setSettings } = useApp();
  const pinned = settings.pinnedItems.includes(item.id);
  const label = pinned ? `${item.name} အကြိုက်ဆုံးမှ ဖယ်မည်` : `${item.name} အကြိုက်ဆုံးထားမည်`;
  return <button className="icon-button" title={label} aria-label={label} aria-pressed={pinned} onClick={() => setSettings(previous => ({ ...previous, pinnedItems: pinned ? previous.pinnedItems.filter(id => id !== item.id) : [...previous.pinnedItems, item.id] }))}><Star size={20} fill={pinned ? "currentColor" : "none"} /></button>;
}

function RoundIndicator({ rounds, goal }: { rounds: number; goal: number }) {
  return (
    <div className="round-indicator">
      <div className="round-dots" aria-hidden="true">
        {Array.from({ length: Math.min(goal, 9) }, (_, index) => <span key={index} className={index < rounds ? "is-lit" : ""} />)}
      </div>
      <p className="round-summary">ပြီးသောပတ်: {number(rounds)} / {number(goal)}</p>
    </div>
  );
}

function CounterScreen({
  category,
  item,
  comboName,
  nextAudioItem,
  onPrevious,
  onNext,
  wake,
  onModeChange,
}: {
  category: Category;
  item: ChantItem;
  comboName?: string;
  nextAudioItem?: ChantItem;
  onPrevious?: () => void;
  onNext?: () => void;
  wake: ReturnType<typeof useWakeLock>;
  onModeChange: (mode: CounterMode) => void;
}) {
  const counter = useCounter(item.id);
  const store = useApp();
  const navigate = useNavigate();
  const goalRounds = counter.session.goalRounds ?? store.settings.goalRounds;
  const roundsDone = counter.session.roundsDone ?? 0;
  const [completed, setCompleted] = useState(false);
  const [goalDialogReady, setGoalDialogReady] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<{
    beads: number;
    goal: number;
  } | null>(null);
  useEffect(() => {
    if (completed) {
      const timer = window.setTimeout(() => setCompleted(false), 2000);
      return () => window.clearTimeout(timer);
    }
  }, [completed, counter.count.rounds]);
  useEffect(() => {
    if (goalDialogReady) return;
    const timer = window.setTimeout(() => setGoalDialogReady(true), 1050);
    return () => window.clearTimeout(timer);
  }, [goalDialogReady]);
  const itemIndex = category.items.findIndex((entry) => entry.id === item.id);
  const previous = category.items[itemIndex - 1];
  const next = category.items[itemIndex + 1];
  const chantAudio = useChantAudio(item, nextAudioItem ?? next, store.settings);
  function changeTarget(beads: number, goal: number) {
    if (beads === counter.session.target && goal === goalRounds) return;
    if (counter.session.count || counter.session.undo.length)
      setPendingTarget({ beads, goal });
    else counter.reset(beads, goal);
  }
  return (
    <main className="counter-page">
      <div className="counter-top">
        <Link
          className="back-link"
          to={comboName ? "/" : `/category/${category.id}`}
        >
          <ArrowLeft size={18} /> နောက်သို့
        </Link>
        <span className="counter-category">{comboName || category.name}</span>
        <PinButton item={item} />
        <Link className="icon-button" to="/settings" aria-label="ဆက်တင်များ" title="ဆက်တင်များ"><Settings size={20} /></Link>
      </div>
      <ModeSwitch mode="single" onChange={onModeChange} />
      <div className="counter-heading">
        <div className="eyebrow justify-center">
          <span className="eyebrow-dot" /> ယခုစိပ်နေသည်
        </div>
        <div className="counter-title-row">
          <h1>{localizeDigits(item.name)}</h1>
          <ReadAloud audio={chantAudio} mode={store.settings.readAloud} />
        </div>
        {item.description && <p>{localizeDigits(item.description)}</p>}
      </div>
      <ChantText text={item.fullText} />
      <div className="counter-stage">
          <CounterButton
            count={counter.session.count}
            target={counter.session.target}
            rounds={roundsDone}
            style={store.settings.beadStyle}
            glow={store.settings.glowEffect}
            textSize={store.settings.chantTextSize}
            disabled={counter.session.goalReached}
            onClick={() => {
              const completedRound = counter.tap();
              if (store.settings.readAloud === "onTap") chantAudio.play(item);
              if (completedRound) {
                const goal = (roundsDone + 1) % goalRounds === 0;
                if (goal && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setGoalDialogReady(false);
                milestoneFeedback(
                  store.settings.vibration,
                  store.settings.sound,
                  goal,
                );
                setCompleted(true);
              }
            }}
          />
      </div>
      <div className="round-message" aria-live="polite">
        {completed ? `${number(1)} ပတ်ပြည့်ပါပြီ` : "\u00a0"}
      </div>
      <RoundIndicator rounds={roundsDone} goal={goalRounds} />
      <div className="counter-summary">
        <div>
          <span>စုစုပေါင်း</span>
          <strong>
            {number(counter.count.total)} <small>ကြိမ်</small>
          </strong>
        </div>
        <div>
          <span>ပတ်ရေ</span>
          <strong>
            {number(counter.count.rounds)} <small>ပတ်</small>
          </strong>
        </div>
      </div>
      <div className="counter-actions">
        <button
          className="button-secondary"
          disabled={!counter.session.undo.length}
          onClick={() => {
            counter.undo();
            setCompleted(false);
          }}
        >
          <Undo2 size={19} /> တစ်ကြိမ်ပြန်ယူမည်
        </button>
        <button
          className="button-secondary"
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={19} /> ယခုအကြိမ် ပြန်စမည်
        </button>
      </div>
      <nav className="counter-navigation" aria-label="စိပ်ရန်စာသားများ">
        {onPrevious ? (
          <button className="button-outline" onClick={onPrevious}>
            <ChevronLeft size={19} /> ရှေ့စာသား
          </button>
        ) : previous ? (
          <Link
            className="button-outline"
            to={`/category/${category.id}/item/${previous.id}`}
          >
            <ChevronLeft size={19} /> ရှေ့စာသား
          </Link>
        ) : (
          <span />
        )}
        {onNext ? (
          <button className="button-outline" onClick={onNext}>
            နောက်စာသား <ChevronRight size={19} />
          </button>
        ) : next ? (
          <Link
            className="button-outline"
            to={`/category/${category.id}/item/${next.id}`}
          >
            နောက်စာသား <ChevronRight size={19} />
          </Link>
        ) : (
          <span />
        )}
      </nav>
      <div className="counter-settings">
        <RoundSettings
          key={`${counter.session.target}:${goalRounds}`}
          beadsPerRound={counter.session.target}
          goalRounds={goalRounds}
          onChange={changeTarget}
        />
        <label className="wake-row">
          <span>
            မျက်နှာပြင်ဖွင့်ထားမည်
            {!wake.supported && <small>ဤဘရောက်ဇာတွင် မရနိုင်ပါ</small>}
            {wake.error && <small>မျက်နှာပြင်ဖွင့်ထား၍ မရပါ</small>}
          </span>
          <input
            type="checkbox"
            className="toggle"
            checked={wake.enabled}
            disabled={!wake.supported}
            onChange={(event) => store.setSettings(previous => ({ ...previous, wakeLock: event.target.checked }))}
          />
        </label>
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="ယခုအကြိမ် ပြန်စမည်လား"
          onClose={() => setConfirmReset(false)}
          onConfirm={() => {
            counter.reset();
            setCompleted(false);
            setConfirmReset(false);
          }}
          confirmLabel="ပြန်စမည်"
        >
          <p>
            ယခုအကြိမ်ကို သုညမှ ပြန်စပါမည်။ စုစုပေါင်းနှင့် မှတ်တမ်းများ မပျက်ပါ။
          </p>
        </ConfirmDialog>
      )}
      {pendingTarget !== null && (
        <ConfirmDialog
          title="အကြိမ်ရေ ပြောင်းမည်လား"
          onClose={() => setPendingTarget(null)}
          onConfirm={() => {
            counter.reset(pendingTarget.beads, pendingTarget.goal);
            setCompleted(false);
            setPendingTarget(null);
          }}
          confirmLabel="ပြောင်းမည်"
        >
          <p>
            အကြိမ်ရေပြောင်းလျှင် ယခုအကြိမ်ကို သုညမှ ပြန်စပါမည်။ စုစုပေါင်းနှင့်
            မှတ်တမ်းများ မပျက်ပါ။
          </p>
        </ConfirmDialog>
      )}
      {counter.session.goalReached && goalDialogReady && (
        <GoalDialog
          rounds={roundsDone}
          beadsPerRound={counter.session.target}
          onContinue={counter.dismissGoal}
          onReset={() => counter.reset()}
          onDone={() => {
            counter.dismissGoal();
            navigate(comboName ? "/" : `/category/${category.id}`);
          }}
        />
      )}
    </main>
  );
}

function SequenceScreen({
  category,
  entry,
  combo,
  wake,
  onModeChange,
}: {
  category: Category;
  entry: ChantItem;
  combo?: Combo;
  wake: ReturnType<typeof useWakeLock>;
  onModeChange: (mode: CounterMode) => void;
}) {
  const store = useApp();
  const navigate = useNavigate();
  const itemMap = new Map(
    availableCategories(store.categories).flatMap((category) =>
      category.items.map((item) => [item.id, item] as const),
    ),
  );
  const items = combo
    ? combo.steps.map((step) => itemMap.get(step.itemId)!)
    : category.items.filter(
        (item) => (item.group || "") === (entry.group || ""),
      );
  const steps =
    combo?.steps ?? items.map((item) => ({ itemId: item.id, repeat: 1 }));
  const entryIndex = items.findIndex((item) => item.id === entry.id);
  const key = combo?.id ?? sequenceKey(category.id, entry.group);
  const rounds = store.groupRounds[key] ?? 0;
  const saved = store.sessionData.sequences[key];
  const initial: SequenceSession = {
    categoryId: category.id,
    group: combo ? undefined : entry.group,
    sourceType: combo ? "combo" : entry.group ? "group" : "category",
    sourceId: combo?.id ?? category.id,
    entryItemId: entry.id,
    currentIndex: entryIndex,
    repeatIndex: 0,
    sessionTaps: 0,
    passes: 0,
    target: store.settings.goalRounds,
    beadsPerRound: store.settings.beadsPerRound,
    goalRounds: store.settings.goalRounds,
    undo: [],
  };
  const sequence = saved
    ? {
        ...saved,
        entryItemId: entry.id,
        currentIndex:
          saved.entryItemId === entry.id && saved.currentIndex < items.length
            ? saved.currentIndex
            : entryIndex,
      }
    : initial;
  const current = items[sequence.currentIndex];
  const next = items[(sequence.currentIndex + 1) % items.length];
  const chantAudio = useChantAudio(current, next, store.settings);
  const beadsPerRound = sequence.beadsPerRound ?? store.settings.beadsPerRound;
  const goalRounds = sequence.goalRounds ?? store.settings.goalRounds;
  const section =
    combo?.id === defaultCombos[0].id
      ? current.id.startsWith("combo-saranagon-")
        ? "သရဏဂုံ"
        : current.id.startsWith("combo-guna9-")
          ? `ဂုဏ်တော် ${number(9)} ပါး`
          : current.id.startsWith("combo-paccaya-")
            ? `${number(24)} ပစ္စည်း`
            : ""
      : "";
  const [completed, setCompleted] = useState(false);
  const [goalDialogReady, setGoalDialogReady] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<{
    beads: number;
    goal: number;
  } | null>(null);
  useEffect(() => {
    if (completed) {
      const timer = window.setTimeout(() => setCompleted(false), 2000);
      return () => window.clearTimeout(timer);
    }
  }, [completed, rounds]);
  useEffect(() => {
    if (goalDialogReady) return;
    const timer = window.setTimeout(() => setGoalDialogReady(true), 1050);
    return () => window.clearTimeout(timer);
  }, [goalDialogReady]);
  function move(index: number) {
    store.saveSequence({ ...sequence, currentIndex: index, repeatIndex: 0 });
    setCompleted(false);
  }
  function reset(beads = beadsPerRound, goal = goalRounds) {
    store.saveSequence({
      ...sequence,
      currentIndex: 0,
      repeatIndex: 0,
      sessionTaps: 0,
      passes: 0,
      progress: 0,
      target: goal,
      beadsPerRound: beads,
      goalRounds: goal,
      goalReached: false,
      undo: [],
    });
    setCompleted(false);
  }
  function changeTarget(beads: number, goal: number) {
    if (beads === beadsPerRound && goal === goalRounds) return;
    if (sequence.sessionTaps || sequence.undo.length)
      setPendingTarget({ beads, goal });
    else reset(beads, goal);
  }
  function switchMode(mode: CounterMode) {
    if (mode === "single" && !combo)
      navigate(`/category/${category.id}/item/${current.id}`, {
        replace: true,
      });
    onModeChange(mode);
  }
  return (
    <main className="counter-page">
      <div className="counter-top">
        <Link
          className="back-link"
          to={combo ? "/" : `/category/${category.id}`}
        >
          <ArrowLeft size={18} /> နောက်သို့
        </Link>
        <span className="counter-category">
          {combo?.name || entry.group || category.name}
        </span>
        <PinButton item={current} />
        <Link className="icon-button" to="/settings" aria-label="ဆက်တင်များ" title="ဆက်တင်များ"><Settings size={20} /></Link>
      </div>
      <ModeSwitch mode="sequence" onChange={switchMode} />
      <div className="counter-heading sequence-heading">
        <div className="eyebrow justify-center">
          <span className="eyebrow-dot" /> ယခုစိပ်နေသည်
        </div>
        <div
          key={`${sequence.currentIndex}:${current.id}`}
          className="sequence-name"
        >
          <div className="counter-title-row">
            <h1>{localizeDigits(current.name)}</h1>
            <ReadAloud audio={chantAudio} mode={store.settings.readAloud} />
          </div>
          {current.description && <p>{localizeDigits(current.description)}</p>}
        </div>
        {steps[sequence.currentIndex].repeat > 1 && (
          <p className="sequence-repeat">
            အကြိမ်ရေ {number(sequence.repeatIndex ?? 0)} /{" "}
            {number(steps[sequence.currentIndex].repeat)}
          </p>
        )}
        <p className="sequence-next">နောက်တစ်ခု: {localizeDigits(next.name)}</p>
      </div>
      <div className="sequence-progress">
        <span>
          {number(sequence.currentIndex + 1)} / {number(items.length)}
        </span>
        <div
          className="sequence-track"
          role="progressbar"
          aria-label="စာသားအစဉ်"
          aria-valuemin={1}
          aria-valuemax={items.length}
          aria-valuenow={sequence.currentIndex + 1}
        >
          <span
            style={{
              transform: `scaleX(${(sequence.currentIndex + 1) / items.length})`,
            }}
          />
        </div>
      </div>
      {section && <p className="sequence-section">{section}</p>}
      <ChantText text={current.fullText} />
      <div className="counter-stage">
          <CounterButton
            count={sequence.sessionTaps % beadsPerRound}
            target={beadsPerRound}
            rounds={sequence.passes}
            style={store.settings.beadStyle}
            glow={store.settings.glowEffect}
            textSize={store.settings.chantTextSize}
            disabled={sequence.goalReached}
            onClick={() => {
              counterFeedback(store.settings.vibration, store.settings.sound);
              const completedRound = store.incrementSequence(sequence, steps);
              if (store.settings.readAloud === "onTap") chantAudio.play(current);
              if (completedRound) {
                const goal = (sequence.passes + 1) % goalRounds === 0;
                if (goal && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setGoalDialogReady(false);
                milestoneFeedback(
                  store.settings.vibration,
                  store.settings.sound,
                  goal,
                );
                setCompleted(true);
              }
            }}
          />
      </div>
      <div className="round-message" aria-live="polite">
        {completed ? `${number(1)} ပတ်ပြည့်ပါပြီ` : "\u00a0"}
      </div>
      <RoundIndicator rounds={sequence.passes} goal={goalRounds} />
      <div className="counter-summary sequence-summary">
        <div>
          <span>ယခုစာသား</span>
          <strong>
            {number(store.counts[current.id]?.total ?? 0)} <small>ကြိမ်</small>
          </strong>
        </div>
        <div>
          <span>ယခုစိပ်ခဲ့သည့်အကြိမ်</span>
          <strong>
            {number(sequence.sessionTaps)} <small>ကြိမ်</small>
          </strong>
        </div>
        <div>
          <span>စုစုပေါင်းပတ်ရေ</span>
          <strong>
            {number(rounds)} <small>ပတ်</small>
          </strong>
        </div>
      </div>
      <div className="counter-actions">
        <button
          className="button-secondary"
          disabled={!sequence.undo.length}
          onClick={() => {
            store.undoSequence(sequence);
            setCompleted(false);
          }}
        >
          <Undo2 size={19} /> တစ်ကြိမ်ပြန်ယူမည်
        </button>
        <button
          className="button-secondary"
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={19} /> ယခုအကြိမ် ပြန်စမည်
        </button>
      </div>
      <nav className="counter-navigation" aria-label="စိပ်ရန်စာသားများ">
        <button
          className="button-outline"
          onClick={() =>
            move((sequence.currentIndex + items.length - 1) % items.length)
          }
        >
          <ChevronLeft size={19} /> ရှေ့စာသား
        </button>
        <button
          className="button-outline"
          onClick={() => move((sequence.currentIndex + 1) % items.length)}
        >
          နောက်စာသား <ChevronRight size={19} />
        </button>
      </nav>
      <details className="sequence-drawer">
        <summary>စာသားရွေးမည်</summary>
        <div>
          {items.map((item, index) => (
            <button
              key={`${item.id}:${index}`}
              className={index === sequence.currentIndex ? "selected" : ""}
              aria-current={
                index === sequence.currentIndex ? "true" : undefined
              }
              onClick={() => move(index)}
            >
              <span>{number(index + 1)}</span>
              {localizeDigits(item.name)}
              {steps[index].repeat > 1 && ` × ${number(steps[index].repeat)}`}
            </button>
          ))}
        </div>
      </details>
      <div className="counter-settings">
        <RoundSettings
          key={`${beadsPerRound}:${goalRounds}`}
          beadsPerRound={beadsPerRound}
          goalRounds={goalRounds}
          onChange={changeTarget}
        />
        <label className="wake-row">
          <span>
            မျက်နှာပြင်ဖွင့်ထားမည်
            {!wake.supported && <small>ဤဘရောက်ဇာတွင် မရနိုင်ပါ</small>}
            {wake.error && <small>မျက်နှာပြင်ဖွင့်ထား၍ မရပါ</small>}
          </span>
          <input
            type="checkbox"
            className="toggle"
            checked={wake.enabled}
            disabled={!wake.supported}
            onChange={(event) => store.setSettings(previous => ({ ...previous, wakeLock: event.target.checked }))}
          />
        </label>
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="ယခုအကြိမ် ပြန်စမည်လား"
          onClose={() => setConfirmReset(false)}
          onConfirm={() => {
            reset();
            setConfirmReset(false);
          }}
          confirmLabel="ပြန်စမည်"
        >
          <p>
            ယခုအကြိမ်နှင့် ရည်မှန်းချက်ပတ်ရေကို ပြန်စပါမည်။ စုစုပေါင်းနှင့်
            မှတ်တမ်းများ မပျက်ပါ။
          </p>
        </ConfirmDialog>
      )}
      {pendingTarget !== null && (
        <ConfirmDialog
          title="ပတ်ရေ ပြောင်းမည်လား"
          onClose={() => setPendingTarget(null)}
          onConfirm={() => {
            reset(pendingTarget.beads, pendingTarget.goal);
            setPendingTarget(null);
          }}
          confirmLabel="ပြောင်းမည်"
        >
          <p>
            ရည်မှန်းချက်ပြောင်းလျှင် ယခုအကြိမ်ကို ပြန်စပါမည်။ စုစုပေါင်းနှင့်
            မှတ်တမ်းများ မပျက်ပါ။
          </p>
        </ConfirmDialog>
      )}
      {sequence.goalReached && goalDialogReady && (
        <GoalDialog
          rounds={sequence.passes}
          beadsPerRound={beadsPerRound}
          onContinue={() =>
            store.saveSequence({ ...sequence, goalReached: false })
          }
          onReset={() => reset()}
          onDone={() => {
            store.saveSequence({ ...sequence, goalReached: false });
            navigate(combo ? "/" : `/category/${category.id}`);
          }}
        />
      )}
    </main>
  );
}
