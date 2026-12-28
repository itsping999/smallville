import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { SaveItem, SavesResponse, LlmConfig, ReverieStatus } from "../api";
import {
  deleteSave,
  fetchSaves,
  fetchLlmConfig,
  fetchReverieStatus,
  startSimulation,
  stopSimulation,
} from "../api";
import Icon from "../components/Icon";

export default function SavesPage() {
  const navigate = useNavigate();
  const [saves, setSaves] = useState<SavesResponse | null>(null);
  const [llm, setLlm] = useState<LlmConfig | null>(null);
  const [reverie, setReverie] = useState<ReverieStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [showLlmModal, setShowLlmModal] = useState(false);

  // New Save Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTemplateCode, setSelectedTemplateCode] = useState<string>("");
  const [newSimName, setNewSimName] = useState<string>("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const loadData = async () => {
    try {
      const [savesData, llmData, revData] = await Promise.all([
        fetchSaves(),
        fetchLlmConfig().catch(() => null),
        fetchReverieStatus().catch(() => null),
      ]);
      setSaves(savesData);
      setLlm(llmData);
      setReverie(revData);
    } catch (e: any) {
      setError(e.message || "Failed to load saves");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Smallville · World Saves";
    loadData();
  }, []);

  const handleStartLive = async (sim: SaveItem) => {
    if (!llm?.api_key_configured) {
      setShowLlmModal(true);
      return;
    }

    try {
      setBusyCode(sim.sim_code);
      await startSimulation(sim.sim_code, sim.sim_code);
      await loadData();
      setTimeout(() => {
        navigate("/live");
      }, 400);
    } catch (e: any) {
      alert(`Failed to start live simulation: ${e.message}`);
      setBusyCode(null);
    }
  };

  const handleStopLive = async () => {
    try {
      setBusyCode("stopping");
      await stopSimulation();
      await new Promise((r) => setTimeout(r, 200));
      await loadData();
    } catch (e: any) {
      alert(`Failed to stop simulation: ${e.message}`);
    } finally {
      setBusyCode(null);
    }
  };

  const handleDeleteSave = async (simCode: string) => {
    const confirmMsg = `Permanently delete the save "${simCode}"? This cannot be undone.`;
    if (!window.confirm(confirmMsg)) {
      return;
    }
    try {
      setBusyCode(`delete-${simCode}`);
      await deleteSave(simCode);
      await loadData();
    } catch (err: any) {
      alert(`Failed to delete save: ${err.message}`);
    } finally {
      setBusyCode(null);
    }
  };

  const handleOpenCreateModal = () => {
    if (!llm?.api_key_configured) {
      setShowLlmModal(true);
      return;
    }
    const templateList = getTemplateList();
    if (templateList.length > 0 && !selectedTemplateCode) {
      setSelectedTemplateCode(templateList[0].sim_code);
    }
    setNewSimName(`town-${Date.now().toString().slice(-4)}`);
    setCreateError(null);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newSimName.trim();
    if (!cleanName) {
      setCreateError("Enter a save name.");
      return;
    }
    if (!/^[A-Za-z0-9_.-]+$/.test(cleanName)) {
      setCreateError(
        "Names may contain only letters, numbers, underscores (_), and hyphens (-).",
      );
      return;
    }
    if (!selectedTemplateCode) {
      setCreateError("Select a world template.");
      return;
    }

    try {
      setIsCreating(true);
      setCreateError(null);
      await startSimulation(selectedTemplateCode, cleanName);
      setTimeout(() => {
        navigate("/live");
      }, 600);
    } catch (err: any) {
      setCreateError(err.message || "Failed to create and start the save.");
      setIsCreating(false);
    }
  };

  const getTemplateList = (): SaveItem[] => {
    if (!saves) return [];
    if (saves.templates && saves.templates.length > 0) {
      return saves.templates;
    }
    return saves.simulations.filter((s) => s.is_base);
  };

  const getDisplaySaves = (): SaveItem[] => {
    if (!saves) return [];
    if (saves.saves && saves.saves.length > 0) {
      return saves.saves;
    }
    return [...saves.demos, ...saves.simulations.filter((s) => !s.is_base)];
  };

  if (loading) {
    return (
      <div className="page saves-page">
        <div className="loading">Loading saves and town worlds...</div>
      </div>
    );
  }

  if (error || !saves) {
    return (
      <div className="page saves-page">
        <div className="error-page">
          <h2>Failed to load saves</h2>
          <p>{error || "Could not load the save list."}</p>
          <button type="button" className="btn-primary" onClick={loadData}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const isLiveRunning = Boolean(reverie?.running);
  const displaySaves = getDisplaySaves();
  const templateList = getTemplateList();

  return (
    <div className="page saves-page">
      <header className="saves-header">
        <div className="saves-title-group">
          <div className="header-badge-row">
            <span className="mode-pill live">Smallville Console</span>
            {llm?.api_key_configured ? (
              <span
                className="llm-status-pill ready"
                title={`Base URL: ${llm.base_url}`}
              >
                <span className="inline-status-dot" aria-hidden="true" /> LLM
                ready ({llm.model || "Custom model"})
              </span>
            ) : (
              <span
                className="llm-status-pill warning"
                onClick={() => setShowLlmModal(true)}
              >
                <Icon name="alert" size={15} /> LLM not configured. Offline
                replay is available; configure .env for live simulation.
              </span>
            )}
          </div>
          <h1>Town worlds and save management</h1>
          <p className="saves-subtitle">
            Browse and manage all town saves. Replay recorded actions or start a
            live LLM simulation.
          </p>
        </div>

        <div className="saves-header-actions">
          <button
            type="button"
            className="btn-primary new-save-btn"
            onClick={handleOpenCreateModal}
          >
            <Icon name="plus" size={17} /> New save
          </button>
        </div>
      </header>

      {isLiveRunning && (
        <section
          className="active-sim-banner"
          aria-label="Running live simulation"
        >
          <div className="active-sim-info">
            <span className="live-pulse" />
            <div>
              <strong>
                Live simulation running in the background: {reverie?.sim_code}
              </strong>
              <p>
                Current step: {reverie?.step ?? 1} • Town time:{" "}
                {reverie?.curr_time || "Advancing..."}
              </p>
            </div>
          </div>
          <div className="active-sim-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigate("/live")}
            >
              <Icon name="eye" size={17} /> Open live monitor
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleStopLive}
              disabled={busyCode === "stopping"}
            >
              {busyCode === "stopping" ? (
                "Stopping..."
              ) : (
                <>
                  <Icon name="stop" size={16} /> Stop simulation
                </>
              )}
            </button>
          </div>
        </section>
      )}

      <main className="saves-content">
        <section className="saves-section">
          <div className="section-title-wrap">
            <div className="section-title-row">
              <div>
                <span className="section-kicker">Town Archives</span>
                <h2>
                  <Icon name="folder" size={20} /> Saves
                </h2>
                <p>
                  Includes bundled demo replays and live simulation saves. Use
                  the actions below to replay a trajectory or start a live
                  simulation.
                </p>
              </div>
              <span className="saves-count-badge">
                {displaySaves.length}{" "}
                {displaySaves.length === 1 ? "save" : "saves"}
              </span>
            </div>
          </div>

          {displaySaves.length === 0 ? (
            <div className="empty-saves-box">
              <p>
                No local saves yet. Use the button above to create one from a
                base world template.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={handleOpenCreateModal}
              >
                <Icon name="plus" size={17} /> Create a save
              </button>
            </div>
          ) : (
            <div className="saves-grid">
              {displaySaves.map((item) => {
                const isStarting = busyCode === item.sim_code;
                const isCurrentLive =
                  isLiveRunning && reverie?.sim_code === item.sim_code;

                return (
                  <article
                    key={item.sim_code}
                    className={`save-card ${isCurrentLive ? "active-live-card" : ""}`}
                  >
                    <div className="save-card-header">
                      <div>
                        {isCurrentLive && (
                          <span className="save-type-badge live active-live-badge">
                            <span
                              className="inline-status-dot"
                              aria-hidden="true"
                            />{" "}
                            Running
                          </span>
                        )}
                        <h3>{item.title.replace(/\s*Demo\b/gi, "")}</h3>
                        <span className="save-code">{item.sim_code}</span>
                      </div>
                      {!isCurrentLive && (
                        <button
                          type="button"
                          className="btn-delete-card"
                          title={`Delete save ${item.sim_code}`}
                          onClick={() => handleDeleteSave(item.sim_code)}
                          disabled={busyCode !== null}
                        >
                          {busyCode === `delete-${item.sim_code}` ? (
                            "..."
                          ) : (
                            <Icon name="trash" size={16} />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="save-meta-row">
                      <div>
                        <dt>Current step</dt>
                        <dd>
                          {item.step ? `${item.step} steps` : "Initial state"}
                        </dd>
                      </div>
                      <div>
                        <dt>Residents</dt>
                        <dd>{item.persona_names.length}</dd>
                      </div>
                      <div>
                        <dt>Seconds per step</dt>
                        <dd>
                          {item.sec_per_step ? `${item.sec_per_step}s` : "10s"}
                        </dd>
                      </div>
                    </div>

                    <div className="save-roster">
                      <span className="roster-label">Cast:</span>
                      <div className="roster-avatars">
                        {item.persona_names.slice(0, 10).map((p) => (
                          <div
                            key={p.underscore}
                            className="avatar-chip"
                            title={p.original}
                          >
                            <img
                              src={`/static/assets/characters/profile/${p.underscore}.png`}
                              alt={p.original}
                              onError={(e) => {
                                (e.target as HTMLImageElement).src =
                                  "/static/img/atlas.png";
                              }}
                            />
                            <span>{p.original}</span>
                          </div>
                        ))}
                        {item.persona_names.length > 10 && (
                          <span className="roster-more">
                            +{item.persona_names.length - 10} more
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="save-actions">
                      {item.can_replay && (
                        <button
                          type="button"
                          className="btn-secondary play-btn"
                          onClick={() =>
                            navigate(
                              `/demo/${item.sim_code}/${item.default_step || item.step || 1}`,
                            )
                          }
                          title="Replay recorded actions and conversations from this save"
                        >
                          <Icon name="play" size={17} /> Replay actions
                        </button>
                      )}
                      {item.can_live &&
                        (isCurrentLive ? (
                          <div className="live-action-row">
                            <button
                              type="button"
                              className="btn-primary live-btn"
                              style={{ flex: 1 }}
                              onClick={() => navigate("/live")}
                            >
                              <Icon name="eye" size={17} /> Live monitor
                            </button>
                            <button
                              type="button"
                              className="btn-secondary live-btn"
                              onClick={handleStopLive}
                              disabled={busyCode === "stopping"}
                              title="Stop the live simulation"
                            >
                              {busyCode === "stopping" ? (
                                "Stopping..."
                              ) : (
                                <>
                                  <Icon name="stop" size={16} /> Stop
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-accent live-btn"
                            onClick={() => handleStartLive(item)}
                            disabled={isLiveRunning || isStarting}
                            title="Continue this save with the background LLM engine"
                          >
                            {isStarting ? (
                              "Starting engine..."
                            ) : (
                              <>
                                <Icon name="bolt" size={17} /> Live simulation
                              </>
                            )}
                          </button>
                        ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Create-save template dialog */}
      {showCreateModal && (
        <div
          className="modal-overlay"
          onClick={() => !isCreating && setShowCreateModal(false)}
        >
          <div
            className="modal-content create-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => !isCreating && setShowCreateModal(false)}
              disabled={isCreating}
            >
              &times;
            </button>
            <h2>Create a town save</h2>
            <p className="modal-subtitle">
              Choose a base world template and a new save name. The world will
              be initialized and the live LLM simulation started.
            </p>

            <form onSubmit={handleCreateSubmit}>
              <span className="template-selection-title">
                1. Choose a world template
              </span>
              <div className="template-grid">
                {templateList.map((tpl) => {
                  const isSelected = selectedTemplateCode === tpl.sim_code;
                  const isExpanded = tpl.sim_code.includes("expanded");
                  const isN25 = tpl.sim_code.includes("n25");

                  return (
                    <div
                      key={tpl.sim_code}
                      className={`template-card ${isSelected ? "selected" : ""}`}
                      onClick={() => setSelectedTemplateCode(tpl.sim_code)}
                    >
                      <span className="template-card-icon">
                        <Icon
                          name={isExpanded ? "map" : isN25 ? "users" : "home"}
                          size={28}
                        />
                      </span>
                      <div className="template-card-info">
                        <strong>{tpl.title}</strong>
                        <p>
                          {isExpanded
                            ? "Expanded map: 3 residents, with a community clinic, central library, arcade, and lakeside park."
                            : isN25
                              ? "Full Stanford town: all 25 residents, with large-scale social interaction."
                              : "Classic town: 3 core residents (Isabella, Maria, and Klaus) in a lightweight simulation."}
                        </p>
                        <span className="template-tag">
                          {tpl.persona_names.length} residents • Template ID:{" "}
                          {tpl.sim_code}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="sim-name-input">
                  2. Enter a new save name (identifier)
                </label>
                <input
                  id="sim-name-input"
                  type="text"
                  className="form-input"
                  value={newSimName}
                  onChange={(e) => setNewSimName(e.target.value)}
                  placeholder="e.g. my_smallville_town"
                  disabled={isCreating}
                  required
                />
                <p className="form-hint">
                  This name is used as the local folder and save ID. Use
                  letters, numbers, underscores, and hyphens only.
                </p>
              </div>

              {createError && (
                <p className="error-detail modal-error">{createError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isCreating || !newSimName.trim()}
                >
                  {isCreating ? (
                    "Creating save and starting engine..."
                  ) : (
                    <>
                      <Icon name="play" size={17} /> Create and start simulation
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LLM configuration dialog */}
      {showLlmModal && (
        <div className="modal-overlay" onClick={() => setShowLlmModal(false)}>
          <div
            className="modal-content llm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setShowLlmModal(false)}
            >
              &times;
            </button>
            <h2>LLM configuration required</h2>
            <p>
              Live simulation requires an LLM to provide real-time reasoning and
              actions. No valid <code>LLM_API_KEY</code>。
            </p>

            <div className="instruction-box">
              <h3>How to enable live simulation</h3>
              <ol>
                <li>
                  Configure your LLM API endpoint and key in <code>.env</code>{" "}
                  at the project root:
                </li>
                <pre className="code-block">
                  LLM_BASE_URL=https://your-api-provider.com/v1{"\n"}
                  LLM_API_KEY=sk-your-actual-api-key{"\n"}
                  LLM_MODEL=gpt-4o-mini
                </pre>
                <li>
                  Run the configuration sync script:
                  <code>python3 scripts/generate_utils.py</code>
                </li>
                <li>
                  Refresh this page. Once the LLM status shows ready, live
                  simulation can start.
                </li>
              </ol>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowLlmModal(false)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
