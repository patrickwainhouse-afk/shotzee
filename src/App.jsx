import { useState, useRef, useEffect } from "react";

// ─── Crypto RNG ───────────────────────────────────────────────────────────────
function secureRandDie() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % 6) + 1;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const UPPER_IDS = ["ones","twos","threes","fours","fives","sixes"];
const LOWER_IDS = ["3oak","4oak","fh","ss","ls","yahtzee","chance"];

const CATEGORIES = [
  { id:"ones",    label:"Ones",         section:"upper" },
  { id:"twos",    label:"Twos",         section:"upper" },
  { id:"threes",  label:"Threes",       section:"upper" },
  { id:"fours",   label:"Fours",        section:"upper" },
  { id:"fives",   label:"Fives",        section:"upper" },
  { id:"sixes",   label:"Sixes",        section:"upper" },
  { id:"3oak",    label:"3 of a Kind",  section:"lower" },
  { id:"4oak",    label:"4 of a Kind",  section:"lower" },
  { id:"fh",      label:"Full House",   section:"lower" },
  { id:"ss",      label:"Sm. Straight", section:"lower" },
  { id:"ls",      label:"Lg. Straight", section:"lower" },
  { id:"yahtzee", label:"SHOTZEE 🥃",   section:"lower" },
  { id:"chance",  label:"Chance",       section:"lower" },
];

const COLORS       = ["#FF6B6B","#FFD93D","#6BCB77","#4D96FF","#FF9FF3","#FFA502"];
const PLAYER_EMOJIS = ["🎲","🍹","🎉","🔥","🌟","🎯"];

// ─── Scoring ──────────────────────────────────────────────────────────────────
function calcScore(id, dice, isJoker=false) {
  if (!dice || dice.length < 5) return 0;
  const c = [0,0,0,0,0,0];
  dice.forEach(d => c[d-1]++);
  const sum = dice.reduce((a,b)=>a+b,0);
  const v = c.filter(Boolean).sort((a,b)=>b-a);
  const isY = v[0]===5;
  switch(id) {
    case "ones":    return c[0];
    case "twos":    return c[1]*2;
    case "threes":  return c[2]*3;
    case "fours":   return c[3]*4;
    case "fives":   return c[4]*5;
    case "sixes":   return c[5]*6;
    case "3oak":    return (v[0]>=3||isJoker)?sum:0;
    case "4oak":    return (v[0]>=4||isJoker)?sum:0;
    case "fh":      return (v[0]===3&&v[1]===2)||isY?25:0;
    case "ss": {
      if(isJoker)return 30;
      const u=[...new Set(dice)].sort((a,b)=>a-b);let mx=1,r=1;
      for(let i=1;i<u.length;i++){if(u[i]===u[i-1]+1){r++;mx=Math.max(mx,r);}else r=1;}
      return mx>=4?30:0;
    }
    case "ls": {
      if(isJoker)return 40;
      const u=[...new Set(dice)].sort((a,b)=>a-b);let mx=1,r=1;
      for(let i=1;i<u.length;i++){if(u[i]===u[i-1]+1){r++;mx=Math.max(mx,r);}else r=1;}
      return mx>=5?40:0;
    }
    case "yahtzee": return isY?50:0;
    case "chance":  return sum;
    default: return 0;
  }
}

function totalScore(sc, shotsReceived=0) {
  const up = UPPER_IDS.reduce((s,id)=>s+(sc[id]??0),0);
  const penalty = shotsReceived * 25;
  return up+(up>=63?35:0)+LOWER_IDS.reduce((s,id)=>s+(sc[id]??0),0)+(sc.yahtzeeBonuses||0)*100 - penalty;
}

function upperSub(sc) {
  return UPPER_IDS.reduce((s,id)=>s+(sc[id]??0),0);
}

function getYahtzeeStatus(sc, dice) {
  if(!dice||dice.length<5)return null;
  if([...new Set(dice)].length!==1)return null;
  if(sc.yahtzee===undefined)return "first";
  if(sc.yahtzee===50)return "bonus";
  if(sc.yahtzee===0)return "zero";
  return null;
}

function getJokerEligible(sc, dice) {
  if(!dice||dice.length<5)return new Set();
  const upperId = UPPER_IDS[dice[0]-1];
  const eligible = new Set();
  if(sc[upperId]===undefined){ eligible.add(upperId); return eligible; }
  LOWER_IDS.forEach(id=>{ if(sc[id]===undefined&&id!=="yahtzee")eligible.add(id); });
  if(eligible.size>0)return eligible;
  UPPER_IDS.forEach(id=>{ if(sc[id]===undefined)eligible.add(id); });
  return eligible;
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const appShell = {
  minHeight:"100vh", background:"#0f0f1e",
  position:"relative", overflow:"hidden", fontFamily:"'Nunito',sans-serif",
};
const bgBubbles = {
  position:"fixed", inset:0, zIndex:0, pointerEvents:"none",
  background:"radial-gradient(circle at 15% 20%,#FF6B6B18 0%,transparent 40%),radial-gradient(circle at 85% 60%,#4D96FF18 0%,transparent 40%),radial-gradient(circle at 50% 80%,#FFD93D10 0%,transparent 40%)",
};
const titleStyle = {
  fontFamily:"'Fredoka One',cursive", fontSize:40, color:"#fff",
  margin:"4px 0", letterSpacing:3, textShadow:"0 0 30px #FF6B6B66",
};
const card = {
  background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)",
  borderRadius:20, padding:"20px", backdropFilter:"blur(10px)",
};
function btnStyle(bg, extra={}) {
  return {
    background:bg, color:"#1a1a2e", border:"none", borderRadius:50,
    padding:"12px 28px", fontFamily:"'Fredoka One',cursive", fontSize:16,
    cursor:"pointer", boxShadow:`0 4px 16px ${bg}66`, fontWeight:"bold",
    letterSpacing:1, ...extra,
  };
}

// ─── Die SVG ──────────────────────────────────────────────────────────────────
const DOT_POSITIONS = {
  1:[[50,50]], 2:[[28,28],[72,72]], 3:[[28,28],[50,50],[72,72]],
  4:[[28,28],[72,28],[28,72],[72,72]], 5:[[28,28],[72,28],[50,50],[28,72],[72,72]],
  6:[[28,22],[72,22],[28,50],[72,50],[28,78],[72,78]],
};

function Die({ value, size=58, onClick, rolling=false }) {
  const isBlank = !value;
  return (
    <div onClick={onClick} style={{
      width:size, height:size, flexShrink:0,
      cursor:onClick?"pointer":"default", userSelect:"none",
      perspective:200,
    }}>
      <div style={{
        width:"100%", height:"100%",
        animation:rolling?"dieRoll 0.6s linear infinite":"none",
        filter:"drop-shadow(0 4px 8px rgba(0,0,0,0.35))",
      }}>
      <style>{`
        @keyframes dieRoll {
          0%   { transform: rotateX(0deg)   rotateY(0deg)   rotateZ(0deg); }
          20%  { transform: rotateX(180deg) rotateY(90deg)  rotateZ(45deg); }
          40%  { transform: rotateX(90deg)  rotateY(270deg) rotateZ(120deg); }
          60%  { transform: rotateX(270deg) rotateY(180deg) rotateZ(200deg); }
          80%  { transform: rotateX(360deg) rotateY(90deg)  rotateZ(300deg); }
          100% { transform: rotateX(360deg) rotateY(360deg) rotateZ(360deg); }
        }
      `}</style>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <linearGradient id="dg" x1="10%" y1="10%" x2="90%" y2="90%">
            <stop offset="0%" stopColor="#fff"/>
            <stop offset="100%" stopColor="#e8e8e8"/>
          </linearGradient>
          <filter id="ds"><feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="rgba(0,0,0,0.2)"/></filter>
        </defs>
        <rect x="4" y="4" width="92" height="92" rx="18" fill="url(#dg)" filter="url(#ds)"/>
        <rect x="10" y="8" width="80" height="30" rx="12" fill="rgba(255,255,255,0.6)"/>
        {!isBlank && (DOT_POSITIONS[value]||[]).map(([cx,cy],i)=>(
          <circle key={i} cx={cx} cy={cy} r="8.5" fill="#1a1a1a"/>
        ))}
      </svg>
      </div>
    </div>
  );
}

// ─── Shot Wheel ───────────────────────────────────────────────────────────────
function ShotWheel({ players, currentPlayer, onResult }) {
  const canvasRef = useRef(null);
  const [spinning, setSpinning] = useState(false);
  const [result,   setResult]   = useState(null);
  const angRef = useRef(0), velRef = useRef(0), rafRef = useRef(null);
  const eligible = players.filter((_,i) => i !== currentPlayer);

  useEffect(() => { drawWheel(0); }, []);

  function drawWheel(angle) {
    const c = canvasRef.current; if(!c) return;
    const ctx = c.getContext("2d");
    const cx = c.width/2, cy = c.height/2, r = cx-10;
    const sl = (2*Math.PI)/eligible.length;
    ctx.clearRect(0,0,c.width,c.height);
    ctx.save(); ctx.shadowBlur=20; ctx.shadowColor="#FFD93D";
    ctx.beginPath(); ctx.arc(cx,cy,r+4,0,2*Math.PI);
    ctx.strokeStyle="#FFD93D"; ctx.lineWidth=3; ctx.stroke(); ctx.restore();
    eligible.forEach((p,i) => {
      const pi = players.indexOf(p), s = angle+i*sl, e = s+sl;
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,s,e); ctx.closePath();
      ctx.fillStyle = COLORS[pi%COLORS.length]; ctx.fill();
      ctx.strokeStyle="#1a1a2e"; ctx.lineWidth=2; ctx.stroke();
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(s+sl/2);
      ctx.textAlign="right"; ctx.fillStyle="#fff";
      ctx.font="bold 13px 'Nunito',sans-serif";
      ctx.shadowColor="rgba(0,0,0,0.5)"; ctx.shadowBlur=4;
      ctx.fillText(p.name, r-10, 5); ctx.restore();
    });
    ctx.beginPath(); ctx.arc(cx,cy,18,0,2*Math.PI);
    ctx.fillStyle="#1a1a2e"; ctx.fill();
    ctx.strokeStyle="#FFD93D"; ctx.lineWidth=3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx,4); ctx.lineTo(cx-10,22); ctx.lineTo(cx+10,22);
    ctx.closePath(); ctx.fillStyle="#FFD93D"; ctx.fill();
  }

  function spin() {
    if(spinning) return;
    setSpinning(true); setResult(null);
    const a = new Uint32Array(1); crypto.getRandomValues(a);
    velRef.current = 0.25 + (a[0]/0xFFFFFFFF)*0.25;
    function go() {
      angRef.current += velRef.current; velRef.current *= 0.985;
      drawWheel(angRef.current);
      if(velRef.current > 0.002) { rafRef.current = requestAnimationFrame(go); }
      else {
        const sl = (2*Math.PI)/eligible.length;
        const norm = (((-angRef.current - Math.PI/2) % (2*Math.PI)) + 2*Math.PI) % (2*Math.PI);
        setResult(eligible[Math.floor(norm/sl) % eligible.length]);
        setSpinning(false);
      }
    }
    rafRef.current = requestAnimationFrame(go);
  }

  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:16}}>
      <p style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:20,margin:0,textAlign:"center"}}>
        🥃 SHOTZEE! Spin to pick who drinks!
      </p>
      <canvas ref={canvasRef} width={260} height={260}
        style={{borderRadius:"50%",cursor:spinning?"not-allowed":"pointer"}}
        onClick={spin}/>
      {!spinning&&!result&&(
        <button onClick={spin} style={btnStyle("#FF6B6B")}>SPIN THE WHEEL!</button>
      )}
      {result&&(
        <div style={{textAlign:"center"}}>
          <div style={{fontSize:32}}>🍺</div>
          <p style={{color:"#fff",fontFamily:"'Fredoka One',cursive",fontSize:22,margin:"4px 0"}}>
            <span style={{color:COLORS[players.indexOf(result)%COLORS.length]}}>{result.name}</span> drinks!
          </p>
          <button onClick={()=>onResult(result)} style={btnStyle("#6BCB77")}>GOT IT!</button>
        </div>
      )}
    </div>
  );
}

// ─── Scorecard Row ────────────────────────────────────────────────────────────
function ScorecardRow({ cat, scorecards, currentPlayerIdx, dice, rollsLeft, onSelect, jokerEligible, isJoker }) {
  return (
    <tr style={{borderBottom:"1px solid rgba(255,255,255,0.07)"}}>
      <td style={{padding:"6px 8px",color:"#ddd",fontSize:12,fontFamily:"'Nunito',sans-serif",whiteSpace:"nowrap"}}>
        {cat.label}
        {isJoker&&jokerEligible?.has(cat.id)&&(
          <span style={{marginLeft:4,fontSize:9,color:"#FFD93D",background:"rgba(255,215,61,0.15)",borderRadius:4,padding:"1px 4px"}}>JOKER</span>
        )}
      </td>
      {scorecards.map((sc,i) => {
        const scored   = sc[cat.id] !== undefined;
        const isCurrent = i === currentPlayerIdx;
        const jokerOk  = isJoker && jokerEligible?.has(cat.id);
        const canScore = isCurrent && !scored && rollsLeft<3 && dice.length===5 && (!isJoker||jokerOk);
        const pot      = canScore ? calcScore(cat.id, dice, jokerOk) : null;
        const val      = scored ? sc[cat.id] : canScore ? pot : null;
        return (
          <td key={i}
            onClick={()=>canScore && onSelect(cat.id, calcScore(cat.id,dice,jokerOk), cat.label)}
            style={{
              padding:"6px 8px", textAlign:"center", fontSize:13,
              fontWeight: scored?"bold":"normal",
              color: scored?"#fff":canScore?(pot>0?"#6BCB77":"#FF6B6B88"):"#555",
              background: canScore?"rgba(107,203,119,0.08)":"transparent",
              cursor: canScore?"pointer":"default",
              borderLeft:"1px solid rgba(255,255,255,0.05)",
              fontFamily:"'Nunito',sans-serif", transition:"background 0.2s",
            }}>
            {val!==null?val:"-"}
          </td>
        );
      })}
    </tr>
  );
}

// ─── First Roll Screen ────────────────────────────────────────────────────────
function FirstRollScreen({ players, onDone }) {
  const [rolls,   setRolls]   = useState(players.map(()=>null));
  const [rolling, setRolling] = useState(false);
  const [done,    setDone]    = useState(false);

  function rollAll() {
    if(rolling||done) return;
    setRolling(true);
    setTimeout(()=>{
      const r = players.map(()=>[0,0,0,0,0].reduce((s)=>s+secureRandDie(),0));
      setRolls(r); setRolling(false); setDone(true);
    },700);
  }

  const maxRoll   = done ? Math.max(...rolls) : 0;
  const winnerIdx = done ? rolls.indexOf(maxRoll) : -1;

  return (
    <div style={{...appShell,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet"/>
      <div style={bgBubbles}/>
      <div style={{position:"relative",zIndex:1,width:"100%",maxWidth:400,textAlign:"center"}}>
        <div style={{fontSize:48,marginBottom:8}}>🎲</div>
        <h2 style={{...titleStyle,fontSize:28,marginBottom:4}}>Who Goes First?</h2>
        <p style={{color:"rgba(255,255,255,0.5)",fontFamily:"'Nunito',sans-serif",fontSize:14,marginBottom:24}}>
          Everyone rolls 5 dice — highest total goes first!
        </p>
        <div style={{...card,marginBottom:20}}>
          {players.map((p,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 0",borderBottom:i<players.length-1?"1px solid rgba(255,255,255,0.07)":"none"}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:20}}>{p.emoji}</span>
                <span style={{color:p.color,fontFamily:"'Fredoka One',cursive",fontSize:16}}>{p.name}</span>
                {done&&i===winnerIdx&&(
                  <span style={{fontSize:12,background:"#FFD93D",color:"#1a1a2e",borderRadius:20,padding:"2px 8px",fontFamily:"'Fredoka One',cursive"}}>FIRST!</span>
                )}
              </div>
              <span style={{color:rolls[i]!=null?"#fff":"#444",fontFamily:"'Fredoka One',cursive",fontSize:20}}>
                {rolls[i]??"-"}
              </span>
            </div>
          ))}
        </div>
        {!done&&(
          <button onClick={rollAll} style={{...btnStyle("#FF6B6B"),width:"100%",fontSize:17}}>
            {rolling?"Rolling...":"ROLL FOR FIRST 🎲"}
          </button>
        )}
        {done&&(
          <button onClick={()=>onDone(winnerIdx)} style={{...btnStyle("#6BCB77"),width:"100%",fontSize:17}}>
            {players[winnerIdx].name} goes first! Let's play →
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Splash Screen ────────────────────────────────────────────────────────────
function SplashScreen({ onDone }) {
  const [phase, setPhase] = useState("fly"); // fly | big | out

  useEffect(() => {
    // Phase 1: fly in (0ms)
    const t1 = setTimeout(() => setPhase("big"),   800);  // settle big
    const t2 = setTimeout(() => setPhase("out"),   2800); // start exit
    const t3 = setTimeout(() => onDone(),          3400); // hand off
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  const fly  = phase === "fly";
  const big  = phase === "big";
  const out  = phase === "out";

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:999,
      background:"#0f0f1e",
      display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center",
      overflow:"hidden",
    }}>
      {/* Background bubbles that pulse in */}
      <div style={{
        position:"absolute", inset:0, pointerEvents:"none",
        opacity: fly ? 0 : out ? 0 : 1,
        transition:"opacity 0.6s ease",
        background:"radial-gradient(circle at 20% 25%,#FF6B6B28 0%,transparent 50%),radial-gradient(circle at 80% 70%,#4D96FF28 0%,transparent 50%),radial-gradient(circle at 55% 80%,#FFD93D18 0%,transparent 45%)",
      }}/>

      {/* Main logo group */}
      <div style={{
        display:"flex", flexDirection:"column", alignItems:"center", gap:8,
        // Fly in from bottom-left small, land center big, fly out upward
        transform: fly
          ? "translate(-120px, 180px) scale(0.15) rotate(-25deg)"
          : out
          ? "translate(0, -120px) scale(1.3) rotate(5deg)"
          : "translate(0, 0) scale(1) rotate(0deg)",
        opacity: fly ? 0 : out ? 0 : 1,
        transition: fly
          ? "none"
          : out
          ? "transform 0.55s cubic-bezier(0.4,0,1,1), opacity 0.4s ease 0.1s"
          : "transform 0.75s cubic-bezier(0.22,1.5,0.36,1), opacity 0.4s ease",
      }}>
        {/* Drink emoji — bounces in slightly ahead */}
        <div style={{
          fontSize: 80,
          filter:"drop-shadow(0 8px 24px rgba(255,107,107,0.5))",
          transform: big ? "scale(1)" : "scale(0.85)",
          transition:"transform 0.4s cubic-bezier(0.22,1.5,0.36,1) 0.1s",
          lineHeight:1,
        }}>
          🥃
        </div>

        {/* SHOTZEE wordmark */}
        <div style={{
          fontFamily:"'Fredoka One',cursive",
          fontSize: 58,
          color:"#FFD93D",
          letterSpacing: 5,
          textShadow:"0 0 40px rgba(255,217,61,0.6), 0 4px 0 rgba(0,0,0,0.4)",
          lineHeight:1,
        }}>
          SHOTZEE
        </div>

        {/* Tagline fades in after logo lands */}
        <div style={{
          color:"rgba(255,255,255,0.45)",
          fontFamily:"'Nunito',sans-serif",
          fontSize:14, letterSpacing:3,
          textTransform:"uppercase",
          opacity: big ? 1 : 0,
          transform: big ? "translateY(0)" : "translateY(8px)",
          transition:"opacity 0.5s ease 0.3s, transform 0.5s ease 0.3s",
        }}>
          Yahtzee · With Shots
        </div>
      </div>

      {/* Dice emoji that flies in from opposite corner */}
      <div style={{
        position:"absolute",
        fontSize:36,
        transform: fly
          ? "translate(140px,-160px) scale(0.2) rotate(30deg)"
          : out
          ? "translate(-80px,140px) scale(0.3) rotate(-20deg)"
          : "translate(90px, -80px) scale(1) rotate(15deg)",
        opacity: fly ? 0 : out ? 0 : 0.55,
        transition: fly
          ? "none"
          : out
          ? "all 0.5s ease"
          : "all 0.8s cubic-bezier(0.22,1.5,0.36,1) 0.1s",
      }}>🎲</div>

      {/* Beer emoji bottom-left */}
      <div style={{
        position:"absolute",
        fontSize:30,
        transform: fly
          ? "translate(-160px,140px) scale(0.15) rotate(-20deg)"
          : out
          ? "translate(100px,-100px) scale(0.2) rotate(20deg)"
          : "translate(-100px, 140px) scale(1) rotate(-12deg)",
        opacity: fly ? 0 : out ? 0 : 0.45,
        transition: fly
          ? "none"
          : out
          ? "all 0.5s ease"
          : "all 0.85s cubic-bezier(0.22,1.5,0.36,1) 0.15s",
      }}>🍺</div>

      {/* Sparkle top-right */}
      <div style={{
        position:"absolute",
        fontSize:24,
        transform: fly
          ? "translate(160px,-140px) scale(0.1)"
          : out
          ? "translate(-60px,120px) scale(0.1)"
          : "translate(120px,-100px) scale(1)",
        opacity: fly ? 0 : out ? 0 : 0.5,
        transition: fly
          ? "none"
          : out
          ? "all 0.45s ease"
          : "all 0.9s cubic-bezier(0.22,1.5,0.36,1) 0.2s",
      }}>✨</div>
    </div>
  );
}


const EMOJI_OPTIONS = [
  "🍺","🍻","🥃","🍷","🥂","🍾","🍸","🍹","🧉","🍶",
  "🥛","🧃","🫗","🍵","☕","🧋","🥤","🫖","🍱","🎰",
  "🎲","🃏","🤙","😵","🥴","🤢","💀","👻","🤠","😎",
  "🤫","🥳","😈","🤡","👽","🦄","🐻","🦁","🐯","🔥",
];

function PlayerSetupRow({ index, name, emoji, onNameChange, onEmojiChange }) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div style={{marginBottom:14}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        {/* Emoji button */}
        <button onClick={()=>setPickerOpen(o=>!o)} style={{
          width:48, height:48, borderRadius:12, border:`2px solid ${pickerOpen?COLORS[index]:"#eee"}`,
          background:pickerOpen?"#fff8f0":"#fff", fontSize:24,
          cursor:"pointer", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center",
          boxShadow:pickerOpen?`0 0 0 3px ${COLORS[index]}33`:"none",
          transition:"all 0.15s",
        }}>
          {emoji}
        </button>
        {/* Name input */}
        <div style={{flex:1,position:"relative"}}>
          <div style={{position:"absolute",left:0,top:0,bottom:0,width:5,borderRadius:"4px 0 0 4px",background:COLORS[index]}}/>
          <input value={name} onChange={e=>onNameChange(e.target.value)}
            placeholder={`Player ${index+1}`} maxLength={12}
            style={{width:"100%",boxSizing:"border-box",border:"2px solid #eee",borderRadius:10,
              padding:"10px 14px 10px 18px",fontSize:15,color:"#1a1a2e",
              fontFamily:"'Nunito',sans-serif",outline:"none"}}
            onFocus={e=>e.target.style.border=`2px solid ${COLORS[index]}`}
            onBlur={e=>e.target.style.border="2px solid #eee"}/>
        </div>
      </div>

      {/* Emoji picker panel */}
      {pickerOpen&&(
        <div style={{
          marginTop:8, padding:10, background:"#fff",
          border:`2px solid ${COLORS[index]}44`, borderRadius:14,
          boxShadow:"0 4px 20px rgba(0,0,0,0.1)",
        }}>
          <p style={{margin:"0 0 8px",fontSize:11,fontWeight:800,letterSpacing:2,color:"#aaa",textTransform:"uppercase"}}>
            Pick your avatar
          </p>
          <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
            {EMOJI_OPTIONS.map(e=>(
              <button key={e} onClick={()=>{ onEmojiChange(e); setPickerOpen(false); }} style={{
                width:40, height:40, borderRadius:10, border:"none",
                background: e===emoji ? COLORS[index] : "#f5f5f5",
                fontSize:20, cursor:"pointer",
                boxShadow: e===emoji ? `0 0 0 2px ${COLORS[index]}, 0 2px 8px ${COLORS[index]}44` : "none",
                transition:"all 0.1s",
                display:"flex", alignItems:"center", justifyContent:"center",
              }}>
                {e}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function Shotzee() {
  const [screen,          setScreen]         = useState("setup");
  const [showSplash,      setShowSplash]     = useState(true);
  const [playerNames,     setPlayerNames]    = useState(["","","","","",""]);
  const [playerEmojis,    setPlayerEmojis]   = useState(["🍺","🥃","🍷","🍻","🥂","🍸"]);
  const [setupStep,       setSetupStep]      = useState("count"); // "count" | 0..n-1
  const [playerCount,     setPlayerCount]    = useState(2);  const [players,         setPlayers]        = useState([]);
  const [scorecards,      setScorecards]     = useState([]);
  const [shots,           setShots]          = useState([]);
  const [ci,              setCI]             = useState(0);
  const [dice,            setDice]           = useState([0,0,0,0,0]);
  const [held,            setHeld]           = useState([false,false,false,false,false]);
  const [rollsLeft,       setRollsLeft]      = useState(3);
  const [rolling,         setRolling]        = useState(false);
  const [rollCount,       setRollCount]      = useState(0);
  const [jokerMode,       setJokerMode]      = useState(false);
  const [jokerEligible,   setJokerEligible]  = useState(null);
  const [pendingScore,    setPendingScore]   = useState(null); // {id, value, label}
  const [pendingBonus,    setPendingBonus]   = useState(false);
  const [expandedPlayer,  setExpandedPlayer] = useState(null);

  // Stable refs so callbacks don't go stale
  const scorecardsRef = useRef(scorecards);
  const playersRef    = useRef(players);
  const ciRef         = useRef(ci);
  const jokerModeRef  = useRef(jokerMode);
  const diceRef       = useRef(dice);
  useEffect(()=>{ scorecardsRef.current = scorecards; },[scorecards]);
  useEffect(()=>{ playersRef.current    = players;    },[players]);
  useEffect(()=>{ ciRef.current         = ci;         },[ci]);
  useEffect(()=>{ jokerModeRef.current  = jokerMode;  },[jokerMode]);
  useEffect(()=>{ diceRef.current       = dice;       },[dice]);

  function resetTurn() {
    setDice([0,0,0,0,0]); setHeld([false,false,false,false,false]);
    setRollsLeft(3); setRolling(false); setRollCount(0); setBlanked(false);
    setJokerMode(false); setJokerEligible(null); setPendingBonus(false); setPendingScore(null);
  }

  function startGame() {
    const ps = playerNames.slice(0,playerCount).map((n,i)=>({
      name:n.trim()||`Player ${i+1}`, emoji:playerEmojis[i], color:COLORS[i],
    }));
    setPlayers(ps); setScorecards(ps.map(()=>({}))); setShots(ps.map(()=>0));
    setCI(0); resetTurn(); setScreen("firstroll");
  }

  // ── Roll ────────────────────────────────────────────────────────────────────
  const [blanked, setBlanked] = useState(false);

  function rollDice() {
    if(rollsLeft===0||rolling) return;
    setRolling(true);
    setBlanked(true); // instantly blank un-held dice
    const snapDice    = [...dice];
    const snapHeld    = [...held];
    const snapRolls   = rollsLeft;
    setTimeout(()=>{
      const newDice = snapDice.map((v,i) => snapHeld[i] ? v : secureRandDie());
      setDice(newDice);
      setBlanked(false); // reveal new values
      setRollsLeft(snapRolls-1);
      setRolling(false);
      setRollCount(c=>c+1);
      // Haptic buzz when dice land
      if(navigator.vibrate) navigator.vibrate(60);
    }, 1400);
  }

  function toggleHold(i) {
    if(rollsLeft===3) return; // no roll yet, can't hold
    if(!dice[i]) return;      // empty die, skip
    setHeld(h=>h.map((v,j)=>j===i?!v:v));
  }

  // ── Score ───────────────────────────────────────────────────────────────────
  function scoreCategory(id, value) {
    const newSC = scorecardsRef.current.map((sc,i)=>
      i===ciRef.current ? {...sc,[id]:value} : sc
    );
    setScorecards(newSC);
    if(id==="yahtzee"&&value===50){ setScreen("wheel"); return; }
    if(jokerModeRef.current){ setJokerMode(false); setJokerEligible(null); setScreen("wheel"); return; }
    advanceTurn(newSC);
  }

  function advanceTurn(newSC) {
    const allDone = newSC.every(sc=>
      Object.keys(sc).filter(k=>k!=="yahtzeeBonuses").length === CATEGORIES.length
    );
    if(allDone){ setScreen("end"); return; }
    const next = (ciRef.current+1) % playersRef.current.length;
    setCI(next); resetTurn();
  }

  function onWheelResult(recipient) {
    const idx = playersRef.current.indexOf(recipient);
    setShots(s=>s.map((v,i)=>i===idx?v+1:v));
    setScreen("game");
    advanceTurn(scorecardsRef.current);
  }

  // ── Yahtzee detection — fires once per completed roll ───────────────────────
  useEffect(()=>{
    if(rollCount===0) return;
    const sc = scorecardsRef.current[ciRef.current];
    if(!sc) return;
    const d  = diceRef.current;
    if(!d.every(v=>v>0)) return;
    const status = getYahtzeeStatus(sc, d);
    if(status==="bonus"){
      const newSC = scorecardsRef.current.map((s,i)=>
        i===ciRef.current ? {...s,yahtzeeBonuses:(s.yahtzeeBonuses||0)+1} : s
      );
      setScorecards(newSC); setPendingBonus(true);
      setJokerEligible(getJokerEligible(sc,d)); setJokerMode(true);
    } else if(status==="first"){
      const t = setTimeout(()=>scoreCategory("yahtzee",50), 900);
      return ()=>clearTimeout(t);
    }
  },[rollCount]);

  // ── SETUP ──────────────────────────────────────────────────────────────────
  if(screen==="setup") return (
    <div style={{minHeight:"100vh",background:"#f7f7f8",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px 24px",fontFamily:"'Nunito',sans-serif"}}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet"/>
      {showSplash && <SplashScreen onDone={()=>setShowSplash(false)}/>}
      <div style={{textAlign:"center",marginBottom:36}}>
        <div style={{fontSize:44,marginBottom:6}}>🎲🥃</div>
        <h1 style={{fontFamily:"'Fredoka One',cursive",fontSize:42,color:"#1a1a2e",margin:0,letterSpacing:2}}>SHOTZEE</h1>
        <p style={{color:"#888",fontSize:13,margin:"4px 0 0",letterSpacing:1}}>Yahtzee. With shots.</p>
      </div>
      <div style={{width:"100%",maxWidth:380,background:"#fff",borderRadius:20,padding:"28px 24px",boxShadow:"0 4px 24px rgba(0,0,0,0.08)"}}>
        {/* ── Step 1: pick count ── */}
        {setupStep==="count"&&(
          <>
            <p style={{fontSize:11,fontWeight:800,letterSpacing:2,color:"#aaa",textTransform:"uppercase",margin:"0 0 10px"}}>How Many Players?</p>
            <div style={{display:"flex",gap:8,marginBottom:28}}>
              {[2,3,4,5,6].map(n=>(
                <button key={n} onClick={()=>setPlayerCount(n)} style={{
                  flex:1,padding:"10px 0",borderRadius:10,fontSize:18,fontWeight:700,
                  fontFamily:"'Nunito',sans-serif",cursor:"pointer",
                  border:playerCount===n?"2px solid #FF6B6B":"2px solid #eee",
                  background:playerCount===n?"#FF6B6B":"#fff",
                  color:playerCount===n?"#fff":"#999",transition:"all 0.15s",
                }}>{n}</button>
              ))}
            </div>
            <button onClick={()=>setSetupStep(0)} style={{
              width:"100%",padding:"14px",borderRadius:12,border:"none",
              background:"#1a1a2e",color:"#FFD93D",fontSize:17,
              fontFamily:"'Fredoka One',cursive",letterSpacing:2,cursor:"pointer",
              boxShadow:"0 4px 16px rgba(26,26,46,0.25)",
            }}>
              NEXT → SET UP PLAYERS
            </button>
          </>
        )}

        {/* ── Step 2: each player sets up in turn ── */}
        {typeof setupStep==="number"&&(
          <>
            {/* Progress dots */}
            <div style={{display:"flex",gap:6,justifyContent:"center",marginBottom:20}}>
              {Array.from({length:playerCount}).map((_,i)=>(
                <div key={i} style={{
                  width:i===setupStep?24:8,height:8,borderRadius:4,
                  background:i<=setupStep?COLORS[i]:"#eee",
                  transition:"all 0.3s",
                }}/>
              ))}
            </div>

            {/* "Pass the phone" prompt */}
            <div style={{
              textAlign:"center",marginBottom:20,
              padding:"12px 16px",
              background:`${COLORS[setupStep]}15`,
              border:`1px solid ${COLORS[setupStep]}33`,
              borderRadius:14,
            }}>
              <div style={{fontSize:32,marginBottom:4}}>📱</div>
              <p style={{
                fontFamily:"'Fredoka One',cursive",fontSize:16,
                color:COLORS[setupStep],margin:0,letterSpacing:1,
              }}>
                Pass the phone to Player {setupStep+1}!
              </p>
              <p style={{color:"#aaa",fontFamily:"'Nunito',sans-serif",fontSize:12,margin:"4px 0 0"}}>
                Set up your name and avatar below
              </p>
            </div>

            {/* This player's setup */}
            <PlayerSetupRow
              index={setupStep}
              name={playerNames[setupStep]}
              emoji={playerEmojis[setupStep]}
              onNameChange={v=>setPlayerNames(n=>n.map((x,j)=>j===setupStep?v:x))}
              onEmojiChange={v=>setPlayerEmojis(e=>e.map((x,j)=>j===setupStep?v:x))}
            />

            {/* Next / Start button */}
            <button
              onClick={()=>{
                if(setupStep<playerCount-1){
                  setSetupStep(setupStep+1);
                } else {
                  startGame();
                }
              }}
              style={{
                width:"100%",marginTop:12,padding:"14px",borderRadius:12,border:"none",
                background:COLORS[setupStep],color:"#1a1a2e",fontSize:17,
                fontFamily:"'Fredoka One',cursive",letterSpacing:2,cursor:"pointer",
                boxShadow:`0 4px 16px ${COLORS[setupStep]}55`,fontWeight:"bold",
              }}>
              {setupStep<playerCount-1
                ? `DONE — PASS TO PLAYER ${setupStep+2} →`
                : "LET'S PLAY! 🎲"}
            </button>

            {/* Back button */}
            <button onClick={()=>setSetupStep(setupStep>0?setupStep-1:"count")}
              style={{width:"100%",marginTop:8,padding:"10px",borderRadius:12,border:"none",
                background:"transparent",color:"#aaa",fontSize:14,
                fontFamily:"'Nunito',sans-serif",cursor:"pointer"}}>
              ← Back
            </button>
          </>
        )}
        <p style={{color:"#ccc",fontSize:11,textAlign:"center",marginTop:20,letterSpacing:1}}>🔞 For responsible adults only. Drink responsibly.</p>
      </div>
    </div>
  );

  // ── FIRST ROLL ─────────────────────────────────────────────────────────────
  if(screen==="firstroll") return (
    <FirstRollScreen players={players} onDone={(w)=>{ setCI(w); setScreen("game"); }}/>
  );

  // ── WHEEL ──────────────────────────────────────────────────────────────────
  if(screen==="wheel") return (
    <div style={{...appShell,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet"/>
      <div style={bgBubbles}/>
      <div style={{position:"relative",zIndex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
        <div style={{fontSize:48,marginBottom:4}}>🥃🎉</div>
        <h2 style={{...titleStyle,fontSize:32,marginBottom:4}}>SHOTZEE!</h2>
        <p style={{color:"#fff",fontFamily:"'Nunito',sans-serif",marginBottom:20}}>
          <span style={{color:players[ci]?.color,fontWeight:"bold"}}>{players[ci]?.name}</span>
          {pendingBonus?" got a bonus Shotzee! (+100pts)":" got a Shotzee!"}
        </p>
        <ShotWheel players={players} currentPlayer={ci} onResult={onWheelResult}/>
      </div>
    </div>
  );

  // ── END ────────────────────────────────────────────────────────────────────
  if(screen==="end") {
    const ranked = players
      .map((p,i)=>({...p, score:totalScore(scorecards[i], shots[i]), shots:shots[i], sc:scorecards[i], origIdx:i}))
      .sort((a,b)=>b.score-a.score);

    const winner = ranked[0];
    const loser  = ranked[ranked.length-1];

    const WINNER_LINES = [
      "They came. They rolled. They conquered. 🎲",
      "Somebody call the ambulance. For everyone else. 🚑",
      "Not even close. This was embarrassing. 👑",
      "Buy this person a drink. They earned it. 🥂",
      "The dice gods have spoken. Bow down. 🙏",
      "Statistically gifted. Or just lucky. Either way. 💅",
    ];
    const LOSER_LINES = [
      "Yikes. Just... yikes. 💀",
      "The dice have filed a restraining order. 🎲",
      "Better luck next liver. 🍺",
      "At least you got to drink the most? 🥃",
      "We don't talk about this. Ever. 🤫",
      "Historic levels of losing. Respect, almost. 😬",
    ];

    const winnerLine = WINNER_LINES[Math.floor(Math.random()*WINNER_LINES.length)];
    const loserLine  = LOSER_LINES[Math.floor(Math.random()*LOSER_LINES.length)];

    function FinalScorecard({ p }) {
      const sc = p.sc;
      const up = UPPER_IDS.reduce((s,id)=>s+(sc[id]??0),0);
      const upBonus = up>=63?35:0;
      const yb = (sc.yahtzeeBonuses||0)*100;
      const penalty = p.shots * 25;
      const Row = ({label,value,color="#fff"})=>(
        <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid rgba(255,255,255,0.05)"}}>
          <span style={{color:"rgba(255,255,255,0.6)",fontFamily:"'Nunito',sans-serif",fontSize:13}}>{label}</span>
          <span style={{color:value!==undefined&&value!==null?color:"#444",fontFamily:"'Fredoka One',cursive",fontSize:14}}>{value??"-"}</span>
        </div>
      );
      return (
        <div style={{marginTop:12}}>
          <div style={{fontSize:10,letterSpacing:2,color:"rgba(255,255,255,0.3)",fontFamily:"'Nunito',sans-serif",marginBottom:4}}>UPPER</div>
          {CATEGORIES.filter(c=>c.section==="upper").map(cat=>(
            <Row key={cat.id} label={cat.label} value={sc[cat.id]}/>
          ))}
          <Row label="Upper Subtotal" value={up} color="#FFD93D"/>
          <Row label={`Bonus ${up>=63?"✓":""}`} value={upBonus>0?"+35":"-"} color="#FFD93D"/>
          <div style={{fontSize:10,letterSpacing:2,color:"rgba(255,255,255,0.3)",fontFamily:"'Nunito',sans-serif",margin:"10px 0 4px"}}>LOWER</div>
          {CATEGORIES.filter(c=>c.section==="lower").map(cat=>(
            <Row key={cat.id} label={cat.label} value={sc[cat.id]} color={cat.id==="yahtzee"?"#FF6B6B":"#fff"}/>
          ))}
          {(sc.yahtzeeBonuses||0)>0&&(
            <Row label={`Shotzee Bonus ${Array.from({length:sc.yahtzeeBonuses}).map(()=>"✓").join("")}`} value={`+${yb}`} color="#FF6B6B"/>
          )}
          {penalty>0&&(
            <Row label={`🥃 Shot Penalty (${p.shots} × -25)`} value={`-${penalty}`} color="#FF6B6B"/>
          )}
          <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",marginTop:4,borderTop:"2px solid rgba(255,255,255,0.15)"}}>
            <span style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:16}}>TOTAL</span>
            <span style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:20}}>{totalScore(sc, p.shots)}</span>
          </div>
        </div>
      );
    }

    return (
      <div style={{...appShell, overflowY:"auto"}}>
        <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet"/>
        <style>{`
          @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.07)} }
          @keyframes shimmer { 0%{background-position:200% center} 100%{background-position:-200% center} }
          @keyframes floatUp { 0%{transform:translateY(0) scale(1);opacity:1} 100%{transform:translateY(-80px) scale(0.5);opacity:0} }
          @keyframes popIn { 0%{transform:scale(0.5);opacity:0} 70%{transform:scale(1.1)} 100%{transform:scale(1);opacity:1} }
          @keyframes slideUp { 0%{transform:translateY(40px);opacity:0} 100%{transform:translateY(0);opacity:1} }
          @keyframes confettiFall {
            0%  { transform: translateY(-20px) rotate(0deg);   opacity:1; }
            100%{ transform: translateY(110vh) rotate(720deg); opacity:0; }
          }
        `}</style>

        {/* Confetti */}
        {Array.from({length:30}).map((_,i)=>{
          const colors=["#FF6B6B","#FFD93D","#6BCB77","#4D96FF","#FF9FF3","#fff"];
          const left=`${Math.random()*100}%`;
          const delay=`${Math.random()*2}s`;
          const dur=`${2+Math.random()*2}s`;
          const size=`${6+Math.random()*8}px`;
          const color=colors[i%colors.length];
          return(
            <div key={i} style={{
              position:"fixed",top:"-10px",left,width:size,height:size,
              borderRadius:Math.random()>0.5?"50%":"2px",
              background:color, zIndex:0, pointerEvents:"none",
              animation:`confettiFall ${dur} ${delay} ease-in forwards`,
            }}/>
          );
        })}

        <div style={{position:"relative",zIndex:1,padding:"0 0 40px"}}>

          {/* ── WINNER HERO ── */}
          <div style={{
            background:`linear-gradient(160deg, #1a0a00, #2a1500, #1a0a00)`,
            padding:"40px 24px 32px",
            textAlign:"center",
            borderBottom:"3px solid #FFD93D",
            position:"relative", overflow:"hidden",
          }}>
            {/* Glow behind winner */}
            <div style={{position:"absolute",inset:0,background:`radial-gradient(circle at 50% 60%, ${winner.color}33 0%, transparent 70%)`,pointerEvents:"none"}}/>

            {/* GAME OVER */}
            <div style={{
              fontFamily:"'Fredoka One',cursive", fontSize:13, letterSpacing:5,
              color:"rgba(255,255,255,0.35)", textTransform:"uppercase", marginBottom:12,
              animation:"slideUp 0.5s ease both",
            }}>— Game Over —</div>

            {/* Winner emoji — big pulse */}
            <div style={{
              fontSize:80, lineHeight:1, marginBottom:8,
              animation:"popIn 0.6s ease both, pulse 2s ease-in-out 0.6s infinite",
              filter:`drop-shadow(0 0 24px ${winner.color})`,
            }}>
              {winner.emoji}
            </div>

            {/* Winner name */}
            <div style={{
              fontFamily:"'Fredoka One',cursive", fontSize:42, lineHeight:1,
              background:`linear-gradient(90deg, ${winner.color}, #FFD93D, ${winner.color})`,
              backgroundSize:"200% auto",
              WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent",
              animation:"shimmer 2s linear infinite, popIn 0.7s ease 0.1s both",
              marginBottom:6,
            }}>
              {winner.name}
            </div>

            <div style={{
              fontFamily:"'Fredoka One',cursive", fontSize:22, color:"#FFD93D",
              letterSpacing:3, marginBottom:12,
              animation:"slideUp 0.5s ease 0.2s both",
            }}>
              WINNER 🏆
            </div>

            <div style={{
              color:"rgba(255,255,255,0.55)", fontFamily:"'Nunito',sans-serif",
              fontSize:15, fontStyle:"italic", marginBottom:20,
              animation:"slideUp 0.5s ease 0.3s both",
            }}>
              "{winnerLine}"
            </div>

            {/* Winner score badge */}
            <div style={{
              display:"inline-block",
              background:"rgba(255,255,255,0.07)", border:`2px solid ${winner.color}66`,
              borderRadius:50, padding:"10px 28px",
              animation:"popIn 0.5s ease 0.4s both",
            }}>
              <span style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:32}}>{winner.score}</span>
              <span style={{color:"rgba(255,255,255,0.4)",fontFamily:"'Nunito',sans-serif",fontSize:13,marginLeft:6}}>pts</span>
            </div>
          </div>

          {/* ── LEADERBOARD ── */}
          <div style={{padding:"20px 16px 0"}}>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:13,letterSpacing:3,color:"rgba(255,255,255,0.3)",textTransform:"uppercase",marginBottom:12,textAlign:"center"}}>
              Final Standings
            </div>

            {ranked.map((p,i)=>{
              const isExp = expandedPlayer===p.origIdx;
              const isWinner = i===0;
              const isLoser  = i===ranked.length-1 && ranked.length>1;
              const medals   = ["🥇","🥈","🥉","4️⃣","5️⃣","6️⃣"];
              return(
                <div key={p.name} style={{
                  marginBottom:10,
                  background: isWinner
                    ? `linear-gradient(135deg,${p.color}22,${p.color}08)`
                    : "rgba(255,255,255,0.03)",
                  border: isWinner
                    ? `1px solid ${p.color}44`
                    : isLoser
                    ? "1px solid rgba(255,107,107,0.2)"
                    : "1px solid rgba(255,255,255,0.06)",
                  borderRadius:16,
                  overflow:"hidden",
                  animation:`slideUp 0.4s ease ${0.1+i*0.08}s both`,
                }}>
                  <div onClick={()=>setExpandedPlayer(isExp?null:p.origIdx)}
                    style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",cursor:"pointer"}}>
                    <span style={{fontSize:isWinner?32:22}}>{medals[i]||"▪️"}</span>
                    <span style={{fontSize:isWinner?28:22}}>{p.emoji}</span>
                    <div style={{flex:1}}>
                      <div style={{
                        color:p.color, fontFamily:"'Fredoka One',cursive",
                        fontSize:isWinner?20:16,
                      }}>
                        {p.name}
                        {isWinner&&<span style={{fontSize:12,marginLeft:8,color:"#FFD93D",opacity:0.8}}>👑 CHAMP</span>}
                        {isLoser&&<span style={{fontSize:11,marginLeft:8,color:"#FF6B6B",opacity:0.7}}>💀 RIP</span>}
                      </div>
                      <div style={{color:"rgba(255,255,255,0.35)",fontSize:11,fontFamily:"'Nunito',sans-serif",marginTop:2}}>
                        🥃 {p.shots} shot{p.shots!==1?"s":""} · {p.shots>0?`-${p.shots*25}pts penalty`:"no penalty 😇"}
                      </div>
                      {isLoser&&ranked.length>1&&(
                        <div style={{color:"#FF6B6B",fontSize:11,fontFamily:"'Nunito',sans-serif",marginTop:2,fontStyle:"italic",opacity:0.7}}>
                          {loserLine}
                        </div>
                      )}
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:isWinner?26:20}}>{p.score}</div>
                      <span style={{color:"rgba(255,255,255,0.25)",fontSize:12,display:"inline-block",transform:isExp?"rotate(180deg)":"none",transition:"transform 0.2s"}}>▾</span>
                    </div>
                  </div>
                  {isExp&&(
                    <div style={{padding:"0 16px 14px",borderTop:"1px solid rgba(255,255,255,0.06)"}}>
                      <FinalScorecard p={p}/>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Play Again ── */}
          <div style={{padding:"16px 16px 0",textAlign:"center"}}>
            <button onClick={()=>{ setSetupStep("count"); setScreen("setup"); }} style={{
              ...btnStyle("#FF6B6B"), width:"100%", fontSize:18,
              animation:"popIn 0.5s ease 0.6s both",
            }}>
              PLAY AGAIN 🎲
            </button>
            <p style={{color:"rgba(255,255,255,0.2)",fontFamily:"'Nunito',sans-serif",fontSize:11,marginTop:12}}>
              Tap any score to see the full scorecard
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── GAME ───────────────────────────────────────────────────────────────────
  const cp          = players[ci];
  const cpSc        = scorecards[ci]||{};
  const bonusProgress = Math.min(upperSub(cpSc)/63,1);
  const upperCats   = CATEGORIES.filter(c=>c.section==="upper");
  const lowerCats   = CATEGORIES.filter(c=>c.section==="lower");
  const activeDice  = dice.filter(Boolean);
  const mustScore   = rollsLeft===0&&!rolling&&activeDice.length===5;

  return (
    <div style={appShell}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet"/>
      <div style={bgBubbles}/>
      <div style={{position:"relative",zIndex:1,maxWidth:480,margin:"0 auto"}}>

        {/* ── Score confirmation modal ── */}
        {pendingScore && (
          <div style={{
            position:"fixed", inset:0, zIndex:100,
            background:"rgba(0,0,0,0.75)",
            display:"flex", alignItems:"center", justifyContent:"center",
            padding:24, backdropFilter:"blur(4px)",
          }}>
            <div style={{
              background:"#1a1a2e", borderRadius:24,
              padding:"28px 24px", width:"100%", maxWidth:340,
              border:"1px solid rgba(255,255,255,0.1)",
              boxShadow:"0 20px 60px rgba(0,0,0,0.6)",
              textAlign:"center",
            }}>
              <div style={{fontSize:40, marginBottom:8}}>✍️</div>
              <h3 style={{fontFamily:"'Fredoka One',cursive", color:"#fff", fontSize:22, margin:"0 0 4px", letterSpacing:1}}>
                Confirm Score
              </h3>
              <p style={{color:"rgba(255,255,255,0.5)", fontFamily:"'Nunito',sans-serif", fontSize:14, margin:"0 0 20px"}}>
                {cp.emoji} {cp.name}
              </p>

              {/* Score preview */}
              <div style={{
                background:"rgba(255,255,255,0.05)", borderRadius:16,
                padding:"16px 20px", marginBottom:24,
                border:"1px solid rgba(255,255,255,0.08)",
              }}>
                <div style={{color:"rgba(255,255,255,0.5)", fontFamily:"'Nunito',sans-serif", fontSize:13, marginBottom:6}}>
                  {pendingScore.label}
                </div>
                <div style={{
                  color: pendingScore.val > 0 ? "#6BCB77" : "#FF6B6B",
                  fontFamily:"'Fredoka One',cursive", fontSize:48, lineHeight:1,
                }}>
                  {pendingScore.val > 0 ? `+${pendingScore.val}` : "0"}
                </div>
                <div style={{color:"rgba(255,255,255,0.3)", fontFamily:"'Nunito',sans-serif", fontSize:12, marginTop:4}}>
                  {pendingScore.val === 0 ? "This will score zero points" : "points added to your score"}
                </div>
              </div>

              {/* Dice preview */}
              <div style={{display:"flex", justifyContent:"center", gap:6, marginBottom:24}}>
                {activeDice.map((v,i)=>(
                  <Die key={i} value={v} size={40}/>
                ))}
              </div>

              {/* Buttons */}
              <div style={{display:"flex", gap:10}}>
                <button
                  onClick={()=>setPendingScore(null)}
                  style={{
                    flex:1, padding:"13px", borderRadius:50, border:"none",
                    background:"rgba(255,255,255,0.08)", color:"rgba(255,255,255,0.7)",
                    fontFamily:"'Fredoka One',cursive", fontSize:16, cursor:"pointer",
                    letterSpacing:1,
                  }}>
                  CANCEL
                </button>
                <button
                  onClick={()=>{ scoreCategory(pendingScore.id, pendingScore.val); setPendingScore(null); }}
                  style={{
                    flex:2, padding:"13px", borderRadius:50, border:"none",
                    background: pendingScore.val > 0
                      ? "linear-gradient(135deg,#6BCB77,#4ade80)"
                      : "linear-gradient(135deg,#FF6B6B,#ef4444)",
                    color:"#1a1a2e",
                    fontFamily:"'Fredoka One',cursive", fontSize:16, cursor:"pointer",
                    letterSpacing:1, fontWeight:"bold",
                    boxShadow: pendingScore.val > 0
                      ? "0 4px 16px rgba(107,203,119,0.4)"
                      : "0 4px 16px rgba(255,107,107,0.4)",
                  }}>
                  CONFIRM ✓
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Slim header */}
        <div style={{background:"rgba(0,0,0,0.35)",borderBottom:"1px solid rgba(255,255,255,0.07)",padding:"8px 16px",display:"flex",alignItems:"center",justifyContent:"center"}}>
          <span style={{fontFamily:"'Fredoka One',cursive",fontSize:20,letterSpacing:3,color:"#FFD93D",textShadow:"0 0 20px rgba(255,217,61,0.45)"}}>
            🎲 SHOTZEE
          </span>
        </div>

        {/* Joker mode banner */}
        {jokerMode&&(
          <div style={{background:"rgba(255,215,61,0.15)",borderBottom:"2px solid #FFD93D",padding:"8px 16px",textAlign:"center"}}>
            <span style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:14,letterSpacing:1}}>
              🃏 BONUS SHOTZEE! +100 pts — pick a category below
            </span>
          </div>
        )}

        {/* Dice area */}
        <div style={{background:"rgba(0,0,0,0.2)",paddingBottom:14}}>

          {/* Active (un-held) dice */}
          <div style={{padding:"14px 12px 6px",display:"flex",gap:8,justifyContent:"center",minHeight:84}}>
            {dice.map((v,i)=>{
              if(held[i]) return <div key={i} style={{width:58,flexShrink:0}}/>;
              const canHold = rollsLeft<3 && v>0 && !rolling;
              const showBlank = blanked && !held[i];
              return (
                <div key={i} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                  <Die value={showBlank ? null : v} rolling={rolling}
                    onClick={canHold?()=>toggleHold(i):undefined}/>
                  {canHold&&(
                    <span style={{fontSize:9,color:"rgba(255,255,255,0.3)",fontFamily:"'Nunito',sans-serif",letterSpacing:1}}>TAP</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Held dice row — sorted lowest to highest */}
          {held.some(Boolean)&&(
            <div style={{margin:"4px 12px 10px",background:"rgba(255,215,61,0.07)",border:"1px solid rgba(255,215,61,0.25)",borderRadius:14,padding:"8px 10px"}}>
              <div style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:11,letterSpacing:2,marginBottom:6}}>🔒 HELD</div>
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                {dice
                  .map((v,i)=>({v,i}))
                  .filter(d=>held[d.i]&&d.v>0)
                  .sort((a,b)=>a.v-b.v)
                  .map(({v,i})=>(
                    <div key={i} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                      <div style={{padding:3,borderRadius:14,border:"2.5px solid #FFD93D",boxShadow:"0 0 10px rgba(255,215,61,0.45)"}}>
                        <Die value={v} size={50} onClick={rollsLeft<3?()=>toggleHold(i):undefined}/>
                      </div>
                      {rollsLeft<3&&(
                        <span style={{fontSize:9,color:"#FFD93D",fontFamily:"'Nunito',sans-serif",letterSpacing:1}}>RELEASE</span>
                      )}
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {/* Roll button */}
          <div style={{display:"flex",justifyContent:"center",padding:"0 16px"}}>
            <button onClick={rollDice} disabled={rollsLeft===0||rolling||jokerMode}
              style={{
                ...btnStyle(rollsLeft>0&&!jokerMode?"#FF6B6B":"#333"),
                opacity:rollsLeft===0||jokerMode?0.5:1,
                fontSize:15, padding:"11px 28px", width:"100%",
              }}>
              {rolling?"Rolling...":rollsLeft===3?"ROLL DICE 🎲":rollsLeft===0||jokerMode?"SCORE NOW ✍️":`RE-ROLL (${rollsLeft} left)`}
            </button>
          </div>

          {mustScore&&!jokerMode&&(
            <p style={{color:"#FFD93D",fontSize:11,textAlign:"center",margin:"8px 0 0",fontFamily:"'Nunito',sans-serif"}}>
              Tap dice to review your selection · then tap a category to score
            </p>
          )}
          {jokerMode&&(
            <p style={{color:"#FFD93D",fontSize:11,textAlign:"center",margin:"8px 0 0",fontFamily:"'Nunito',sans-serif"}}>
              Tap a highlighted JOKER category below
            </p>
          )}
          {rollsLeft<3&&rollsLeft>0&&!jokerMode&&(
            <p style={{color:"rgba(255,255,255,0.35)",fontSize:11,textAlign:"center",margin:"8px 0 0",fontFamily:"'Nunito',sans-serif"}}>
              Tap a die to hold · tap a score below to bank early
            </p>
          )}
        </div>

        {/* Scorecard */}
        <div style={{overflowX:"auto",padding:"0 4px 80px"}}>

          {/* Player info header */}
          <div style={{background:`linear-gradient(135deg,${cp.color}22,${cp.color}08)`,borderBottom:`2px solid ${cp.color}44`,padding:"12px 14px 10px"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
              <div style={{fontFamily:"'Fredoka One',cursive",fontSize:20,color:cp.color}}>
                {cp.emoji} {cp.name}'s Turn
              </div>
              <div>
                <span style={{color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:24}}>{totalScore(cpSc, shots[ci])}</span>
                <span style={{color:"#666",fontSize:11,fontFamily:"'Nunito',sans-serif",marginLeft:4}}>pts</span>
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:14}}>
              <div style={{display:"flex",alignItems:"center",gap:5}}>
                <span style={{fontSize:14}}>🥃</span>
                <span style={{color:"#aaa",fontFamily:"'Nunito',sans-serif",fontSize:12}}>
                  {shots[ci]} shot{shots[ci]!==1?"s":""}
                </span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:5}}>
                <span style={{color:"#aaa",fontFamily:"'Nunito',sans-serif",fontSize:12}}>Rolls:</span>
                <div style={{display:"flex",gap:4}}>
                  {[1,2,3].map(n=>(
                    <div key={n} style={{width:8,height:8,borderRadius:"50%",
                      background:rollsLeft>=n?"#FF6B6B":"rgba(255,255,255,0.12)",
                      boxShadow:rollsLeft>=n?"0 0 5px #FF6B6B88":"none",transition:"all 0.3s"}}/>
                  ))}
                </div>
              </div>
              <div style={{flex:1,display:"flex",alignItems:"center",gap:6}}>
                <span style={{color:"#FFD93D",fontFamily:"'Nunito',sans-serif",fontSize:11,whiteSpace:"nowrap"}}>Bonus</span>
                <div style={{flex:1,height:5,background:"rgba(255,255,255,0.1)",borderRadius:3}}>
                  <div style={{height:"100%",borderRadius:3,width:`${bonusProgress*100}%`,
                    background:bonusProgress>=1?"linear-gradient(90deg,#6BCB77,#4ade80)":"linear-gradient(90deg,#FFD93D,#FFA500)",
                    transition:"width 0.4s",boxShadow:bonusProgress>=1?"0 0 6px #6BCB7788":"none"}}/>
                </div>
                <span style={{color:bonusProgress>=1?"#6BCB77":"#aaa",fontFamily:"'Nunito',sans-serif",fontSize:10,whiteSpace:"nowrap"}}>
                  {bonusProgress>=1?"+35 ✓":`${upperSub(cpSc)}/63`}
                </span>
              </div>
            </div>
          </div>

          <table style={{width:"100%",borderCollapse:"collapse",minWidth:280}}>
            <thead>
              <tr style={{background:"rgba(255,255,255,0.04)"}}>
                <th style={{padding:"8px",color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:13,textAlign:"left"}}>Category</th>
                {players.map((p,i)=>(
                  <th key={i} style={{padding:"8px",color:p.color,fontFamily:"'Fredoka One',cursive",fontSize:13,borderLeft:"1px solid rgba(255,255,255,0.05)",minWidth:52}}>
                    {p.name.charAt(0)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={players.length+1} style={{padding:"4px 8px",color:"#FFD93D88",fontSize:10,fontFamily:"'Nunito',sans-serif",letterSpacing:1}}>UPPER SECTION</td>
              </tr>
              {upperCats.map(cat=>(
                <ScorecardRow key={cat.id} cat={cat} scorecards={scorecards} currentPlayerIdx={ci}
                  dice={activeDice} rollsLeft={rollsLeft}
                  onSelect={(id,val,label)=>setPendingScore({id,val,label})}
                  jokerEligible={jokerEligible} isJoker={jokerMode}/>
              ))}
              {/* Upper bonus */}
              <tr style={{background:"rgba(255,215,0,0.04)"}}>
                <td style={{padding:"6px 8px",color:"#FFD93D",fontSize:11,fontFamily:"'Nunito',sans-serif"}}>
                  Bonus (≥63)
                  <div style={{width:"100%",height:3,background:"rgba(255,255,255,0.1)",borderRadius:2,marginTop:3}}>
                    <div style={{width:`${bonusProgress*100}%`,height:"100%",background:"#FFD93D",borderRadius:2,transition:"width 0.4s"}}/>
                  </div>
                </td>
                {players.map((_,i)=>{
                  const sub=upperSub(scorecards[i]);
                  return (
                    <td key={i} style={{padding:"6px 8px",textAlign:"center",color:sub>=63?"#FFD93D":"#555",fontSize:12,fontFamily:"'Nunito',sans-serif",borderLeft:"1px solid rgba(255,255,255,0.05)"}}>
                      {sub>=63?"+35":`${sub}/63`}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td colSpan={players.length+1} style={{padding:"4px 8px",color:"#FF6B6B88",fontSize:10,fontFamily:"'Nunito',sans-serif",letterSpacing:1}}>LOWER SECTION</td>
              </tr>
              {lowerCats.map(cat=>(
                <ScorecardRow key={cat.id} cat={cat} scorecards={scorecards} currentPlayerIdx={ci}
                  dice={activeDice} rollsLeft={rollsLeft}
                  onSelect={(id,val,label)=>setPendingScore({id,val,label})}
                  jokerEligible={jokerEligible} isJoker={jokerMode}/>
              ))}
              {/* Shotzee bonus row */}
              <tr style={{background:"rgba(255,107,107,0.04)"}}>
                <td style={{padding:"6px 8px",color:"#FF6B6B",fontSize:11,fontFamily:"'Nunito',sans-serif"}}>Shotzee Bonus</td>
                {players.map((_,i)=>{
                  const bonuses = scorecards[i]?.yahtzeeBonuses||0;
                  return (
                    <td key={i} style={{padding:"6px 8px",textAlign:"center",borderLeft:"1px solid rgba(255,255,255,0.05)"}}>
                      <div style={{display:"flex",flexWrap:"wrap",gap:2,justifyContent:"center"}}>
                        {bonuses>0
                          ? Array.from({length:bonuses}).map((_,bi)=>(
                              <span key={bi} style={{color:"#FF6B6B",fontSize:13,fontWeight:"bold"}}>✓</span>
                            ))
                          : <span style={{color:"#444",fontSize:11}}>—</span>
                        }
                      </div>
                      {bonuses>0&&<div style={{color:"#FF6B6B",fontSize:10,fontFamily:"'Nunito',sans-serif"}}>{bonuses*100}pts</div>}
                    </td>
                  );
                })}
              </tr>
              {/* Shot penalty row */}
              <tr style={{background:"rgba(255,107,107,0.04)"}}>
                <td style={{padding:"6px 8px",color:"#FF6B6B",fontSize:11,fontFamily:"'Nunito',sans-serif"}}>
                  🥃 Shot Penalty
                </td>
                {players.map((_,i)=>{
                  const penalty = shots[i]*25;
                  return (
                    <td key={i} style={{padding:"6px 8px",textAlign:"center",
                      color:penalty>0?"#FF6B6B":"#444",
                      fontFamily:"'Fredoka One',cursive",fontSize:13,
                      borderLeft:"1px solid rgba(255,255,255,0.05)"}}>
                      {penalty>0 ? `-${penalty}` : "—"}
                    </td>
                  );
                })}
              </tr>
              {/* Total */}
              <tr style={{background:"rgba(255,255,255,0.06)",borderTop:"2px solid rgba(255,255,255,0.15)"}}>
                <td style={{padding:"8px",color:"#FFD93D",fontFamily:"'Fredoka One',cursive",fontSize:14}}>TOTAL</td>
                {players.map((p,i)=>(
                  <td key={i} style={{padding:"8px",textAlign:"center",color:p.color,fontFamily:"'Fredoka One',cursive",fontSize:16,borderLeft:"1px solid rgba(255,255,255,0.05)"}}>
                    {totalScore(scorecards[i], shots[i])}
                  </td>
                ))}
              </tr>
              {/* Shots */}
              <tr style={{background:"rgba(255,107,107,0.06)"}}>
                <td style={{padding:"8px",color:"#FF6B6B",fontFamily:"'Fredoka One',cursive",fontSize:13}}>🥃 SHOTS</td>
                {players.map((p,i)=>(
                  <td key={i} style={{padding:"8px",textAlign:"center",color:"#FF6B6B",fontFamily:"'Fredoka One',cursive",fontSize:15,borderLeft:"1px solid rgba(255,255,255,0.05)"}}>
                    {shots[i]}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
