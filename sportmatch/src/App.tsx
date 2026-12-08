import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Compass,
  Dumbbell,
  RotateCcw,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { questions } from './data/questions';
import { sports } from './data/sports';
import type { AnswerMatch } from './lib/sportmatch-types';

function getRecommendations(answers: number[]) {
  const responses = questions.flatMap((question, questionIndex) => {
    const option = question.options[answers[questionIndex]];
    return option ? [{ option, questionIndex }] : [];
  });
  const totalPreferencePoints = responses.reduce(
    (total, response) =>
      total +
      response.option.tags.reduce(
        (points, tag) => points + (response.option.weights?.[tag] ?? 1),
        0,
      ),
    0,
  );
  const exploreMultiple = responses.some(
    (response) => response.option.exploreMultiple,
  );
  const preferenceSeed = answers.reduce(
    (seed, answer, index) => (seed * 37 + (answer + 1) * (index + 11)) % 1_000_003,
    17,
  );
  const preferenceTieBreak = (id: string) =>
    [...id].reduce(
      (hash, character) => (hash * 31 + character.charCodeAt(0)) % 1_000_003,
      preferenceSeed,
    );

  const scored = sports.map((sport) => {
    const matches: AnswerMatch[] = responses.flatMap(({ option, questionIndex }) => {
      const matchingTags = option.tags.filter((tag) =>
        sport.tags.includes(tag),
      );
      if (matchingTags.length === 0) return [];

      const explanation = option.exploreMultiple
        ? `${sport.name} aporta una actividad distinta para que compares estilos antes de elegir.`
        : [...matchingTags]
            .sort(
              (a, b) =>
                (option.weights?.[b] ?? 1) - (option.weights?.[a] ?? 1),
            )
            .map((tag) => sport.reasons[tag])
            .find((reason): reason is string => Boolean(reason));
      return [{
        answer: option.text,
        explanation: explanation ?? sport.intro,
        points: matchingTags.reduce(
          (points, tag) => points + (option.weights?.[tag] ?? 1),
          0,
        ),
        questionIndex,
      }];
    });
    const score = matches.reduce((total, match) => total + match.points, 0);
    const affinity = totalPreferencePoints
      ? Math.round((score / totalPreferencePoints) * 100)
      : 0;
    const level =
      affinity >= 30
        ? 'Varias preferencias coinciden'
        : affinity >= 15
          ? 'Algunas preferencias coinciden'
          : 'Opción para explorar';

    return {
      ...sport,
      score,
      affinity,
      level,
      coverage: matches.length,
      matches: [...matches]
        .sort(
          (a, b) =>
            b.points - a.points || b.questionIndex - a.questionIndex,
        )
        .slice(0, 3),
    };
  });

  const compare = (
    a: (typeof scored)[number],
    b: (typeof scored)[number],
  ) =>
    b.score - a.score ||
    b.coverage - a.coverage ||
    preferenceTieBreak(a.id) - preferenceTieBreak(b.id);
  const remaining = [...scored].sort(compare);
  const recommendations: typeof scored = [];

  while (recommendations.length < 3 && remaining.length > 0) {
    const strongest = remaining[0];
    let selected = strongest;

    if (exploreMultiple) {
      const differentGroup = remaining.find(
        (candidate) =>
          !recommendations.some(
            (recommendation) =>
              recommendation.recommendationGroup ===
              candidate.recommendationGroup,
          ),
      );
      if (differentGroup && strongest.score - differentGroup.score <= 2) {
        selected = differentGroup;
      }
    }

    recommendations.push(selected);
    remaining.splice(remaining.indexOf(selected), 1);
    remaining.sort(compare);
  }

  return recommendations;
}

function App() {
  const [screen, setScreen] = useState<'welcome' | 'quiz' | 'results'>('welcome');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>(Array(questions.length).fill(-1));
  const [showRequired, setShowRequired] = useState(false);

  const reset = () => {
    setAnswers(Array(questions.length).fill(-1));
    setQuestionIndex(0);
    setShowRequired(false);
    setScreen('welcome');
  };
  const begin = () => { setAnswers(Array(questions.length).fill(-1)); setQuestionIndex(0); setScreen('quiz'); };
  const choose = (index: number) => {
    setAnswers((previous) => previous.map((answer, i) => i === questionIndex ? index : answer));
    setShowRequired(false);
  };
  const next = () => {
    if (answers[questionIndex] < 0) { setShowRequired(true); return; }
    if (questionIndex === questions.length - 1) { setScreen('results'); return; }
    setQuestionIndex((index) => index + 1);
    setShowRequired(false);
  };
  const back = () => {
    if (questionIndex === 0) setScreen('welcome');
    else setQuestionIndex((index) => index - 1);
    setShowRequired(false);
  };
  const recommendations =
    screen === 'results' ? getRecommendations(answers) : [];

  return (
    <main className="app-shell">
      {screen === 'welcome' && <div className="page-wrap">
        <header className="topbar">
          <div className="brand" data-testid="text-brand"><span className="brand-mark"><Activity size={18} strokeWidth={2.6} /></span>MovingMatch</div>
          <div className="top-note">Encuentra tu forma de moverte</div>
        </header>
        <section className="welcome" aria-labelledby="welcome-title">
          <div>
            <div className="eyebrow">Tu próxima pasión puede empezar aquí</div>
            <h1 className="hero-title" id="welcome-title">Hay una forma de moverte<br />que va <em>contigo.</em></h1>
            <p className="hero-copy">Responde unas preguntas sobre tus gustos y descubre deportes, danza y otras actividades físicas que podrían interesarte. Sin notas ni respuestas correctas: solo tus preferencias.</p>
            <button className="primary-btn" onClick={begin} data-testid="button-start">
              Descubrir mis opciones <ArrowRight size={18} />
            </button>
            <div className="hero-meta" data-testid="text-quiz-details">
              <span><Clock3 size={15} /> Unos 5 minutos</span>
              <span><Check size={15} /> {questions.length} preguntas</span>
            </div>
          </div>
          <div className="hero-art" aria-label="Ilustración deportiva">
            <div className="art-orbit"><span className="orbit-dot" /></div>
            <div className="art-ball"><Activity /></div>
            <div className="art-tag tag-one"><Users size={16} /> En equipo</div>
            <div className="art-tag tag-two"><Zap size={16} /> A tu ritmo</div>
            <div className="art-tag tag-three"><Compass size={16} /> A tu manera</div>
          </div>
        </section>
        <footer className="footer-line"><span>Una guía para explorar, no una etiqueta.</span><span>Tu juego. Tus reglas.</span></footer>
      </div>}

      {screen === 'quiz' && <div className="quiz-layout">
        <header className="quiz-top">
          <div className="brand" data-testid="text-brand"><span className="brand-mark"><Activity size={18} strokeWidth={2.6} /></span>MovingMatch</div>
          <div className="quiz-progress-wrap">
            <span className="progress-label" data-testid="text-progress">Pregunta {questionIndex + 1} de {questions.length}</span>
            <div className="progress-track" role="progressbar" aria-label="Progreso del cuestionario" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={questionIndex + 1} data-testid="progress-quiz">
              <div className="progress-fill" style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} />
            </div>
          </div>
        </header>
        <section className="quiz-main" aria-live="polite">
          <aside className="quiz-aside">
            <div className="aside-count" aria-hidden="true"><strong>{String(questionIndex + 1).padStart(2, '0')}</strong> / {questions.length}</div>
            <div className="aside-art"><Dumbbell /></div>
            <p className="aside-quote">No hace falta saber ya cuál es tu deporte. Basta con tener curiosidad.</p>
          </aside>
          <div className="question-panel" key={questionIndex}>
            <div className="question-kicker">Vamos a conocerte un poco</div>
            <h1 className="question-title" data-testid="text-question">{questions[questionIndex].prompt}</h1>
            <p className="question-hint" data-testid="text-question-hint">{questions[questionIndex].hint}</p>
            <div className="answer-list" role="group" aria-label="Opciones de respuesta">
              {questions[questionIndex].options.map((option, index) => {
                const selected = answers[questionIndex] === index;
                return <button
                  type="button"
                  className="answer-option"
                  aria-pressed={selected}
                  key={option.text}
                  onClick={() => choose(index)}
                  data-testid={`option-answer-${questionIndex + 1}-${index + 1}`}
                >
                  <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                  <span className="answer-text">{option.text}</span>
                  {selected && <Check className="answer-check" size={19} aria-hidden="true" />}
                </button>;
              })}
            </div>
            <div className="required-note" role="status" data-testid="status-required">{showRequired ? 'Elige una opción para continuar.' : ' '}</div>
            <div className="quiz-actions">
              <button type="button" className="quiet-btn" onClick={back} data-testid="button-back"><ArrowLeft size={17} /> Anterior</button>
              <button type="button" className="primary-btn next-btn" onClick={next} data-testid="button-next">
                {questionIndex === questions.length - 1 ? 'Ver mis resultados' : 'Siguiente'} <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </section>
      </div>}

      {screen === 'results' && <div className="results-main">
        <header className="quiz-top">
          <div className="brand" data-testid="text-brand"><span className="brand-mark"><Activity size={18} strokeWidth={2.6} /></span>MovingMatch</div>
          <button type="button" className="quiet-btn" onClick={reset} data-testid="button-restart-top"><RotateCcw size={16} /> Empezar de nuevo</button>
        </header>
        <section aria-labelledby="results-title">
          <div className="results-head">
            <div>
              <div className="eyebrow">Tu mapa de posibilidades</div>
               <h1 className="results-title" id="results-title" data-testid="text-results-title">Tres actividades.<br />Un montón de caminos.</h1>
              <p className="results-sub" data-testid="text-results-summary">Estas tres opciones reúnen coincidencias con tus {questions.length} respuestas.</p>
            </div>
            <button type="button" className="primary-btn" onClick={reset} data-testid="button-restart">
              Hacer el test otra vez <RotateCcw size={17} />
            </button>
          </div>
          <h2 className="results-section-title" data-testid="text-why-title">¿Por qué estas opciones podrían ser para ti?</h2>
           <p className="results-method-intro">Cada respuesta aporta puntos según los rasgos que comparte con las actividades. Las recomendaciones se ordenan por el conjunto de tus preferencias.</p>
          <div className="result-list" data-testid="list-recommendations">
            {recommendations.map((sport, index) => {
              const Icon = sport.icon;
              const percentage = sport.affinity;
              return <article
                className="result-card"
                key={sport.id}
                data-testid={`card-recommendation-${sport.id}`}
                data-score={sport.score}
                data-affinity={sport.affinity}
                data-group={sport.recommendationGroup}
              >
                <div className="sport-icon"><Icon aria-hidden="true" /></div>
                <div className="sport-heading">
                  <div className="sport-rank">Opción {index + 1}</div>
                  <h2 className="sport-name" data-testid={`text-sport-${sport.id}`}>{sport.name}</h2>
                  <p className="sport-reason" data-testid={`text-reason-${sport.id}`}>{sport.intro}</p>
                </div>
                <div className="match-score" aria-label={`Afinidad orientativa ${percentage} por ciento`}>
                  <div className="score-number" data-testid={`text-score-${sport.id}`}>{percentage}%</div>
                  <div className="score-label">{sport.level}</div>
                  <div className="score-track" aria-hidden="true"><span style={{ width: `${percentage}%` }} /></div>
                </div>
                <div className="recommendation-details">
                  <section className="recommendation-detail">
                    <h3>Coincidencias en tus respuestas</h3>
                    {sport.matches.length > 0 ? (
                      <ul className="match-list">
                        {sport.matches.map((match, matchIndex) => (
                          <li key={`${sport.id}-match-${matchIndex}`} data-testid={`text-match-${sport.id}-${matchIndex + 1}`}>
                            <q>{match.answer}</q> {match.explanation}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No encontramos una coincidencia clara en tus respuestas. La dejamos como una opción para explorar si te da curiosidad.</p>
                    )}
                  </section>
                  <section className="recommendation-detail">
                    <h3>Capacidades que podrías desarrollar</h3>
                    <ul>
                      {sport.capabilities.map((capability) => <li key={capability}>{capability}</li>)}
                    </ul>
                  </section>
                  <section className="recommendation-detail">
                    <h3>Entorno habitual</h3>
                    <p>{sport.setting}</p>
                  </section>
                </div>
              </article>;
            })}
          </div>
          <div className="result-note" data-testid="text-results-note">
            <Sparkles size={18} />
             <span>El porcentaje es una comparación orientativa de coincidencias en tus respuestas; no mide talento ni aptitud física. No se descuentan puntos por no haber practicado antes. Usa estas ideas como punto de partida.</span>
          </div>
          <section className="first-step-section" aria-labelledby="first-step-title" data-testid="section-first-step">
            <h2 id="first-step-title">Tu primer paso</h2>
             <p>Para probar cualquiera de estas actividades, busca una clase de iniciación y pide orientación a una persona capacitada.</p>
            <ul className="first-step-list">
              {recommendations.map((sport) => (
                <li key={sport.id} data-testid={`text-first-step-${sport.id}`}>
                  <strong>{sport.name}:</strong> {sport.firstStep}
                </li>
              ))}
            </ul>
          </section>
          <details className="score-method" data-testid="details-scoring">
            <summary>¿Cómo se calcula la compatibilidad?</summary>
             <p>Cada rasgo relacionado aporta puntos y algunas preferencias de fuerza reciben un peso adicional para actividades afines. Las recomendaciones combinan todas tus respuestas; ninguna respuesta por sí sola decide el resultado. El porcentaje compara las coincidencias acumuladas y no mide talento ni experiencia. Si elegiste probar varias actividades, favorecemos opciones de grupos distintos cuando sus puntajes están cerca.</p>
          </details>
          <div className="results-bottom">
            <span className="answers-count" data-testid="text-answers-complete">Basado en tus {questions.length} respuestas</span>
            <button type="button" className="primary-btn" onClick={reset} data-testid="button-restart-bottom">Volver a empezar <RotateCcw size={17} /></button>
          </div>
        </section>
      </div>}
    </main>
  );
}

export default App;
