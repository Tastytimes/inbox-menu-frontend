import React, { useId, useRef, useState } from "react";
import { createFineDineTableRequest } from "../api/restaurantApi";
import { useTableRequestStatus } from "../hooks/useTableRequestStatus";

const QUICK_REQUESTS = [
  { id: "captain", label: "Call captain", summary: "a captain visit", type: "other", note: "Please send the captain to our table.", confirmation: "Captain called." },
  { id: "water", label: "Request water", summary: "water", type: "water", confirmation: "Water requested." },
  { id: "help", label: "Get help", summary: "table assistance", type: "other", note: "Please send someone to help at our table.", confirmation: "Help requested." },
  { id: "bill", label: "Request bill", summary: "the bill", type: "bill", confirmation: "Bill requested." },
];

const TableRequestActions = ({ slug, sessionId, guestId, guestPhone, canRequestBill, onCompleted }) => {
  const headingId = useId();
  const { requests, trackRequest } = useTableRequestStatus({ slug, sessionId, guestId, onCompleted });
  const requestInFlight = useRef(false);
  const [sending, setSending] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [note, setNote] = useState("");

  const sendRequest = async ({ id, type, note, summary, confirmation }) => {
    if (requestInFlight.current) return;

    requestInFlight.current = true;
    setSending(id);
    setFeedback(null);
    try {
      const result = await createFineDineTableRequest(slug, {
        type,
        ...(note ? { note } : {}),
        guestId,
        guestPhone,
      });
      trackRequest(result?.request?.id, summary);
      setFeedback({ message: confirmation });
      if (id === "details") {
        setNote("");
        setDetailsOpen(false);
      }
    } catch (error) {
      const message = error.response?.data?.message;
      setFeedback({
        message: typeof message === "string" && message ? message : "Could not send your request. Try again.",
        isError: true,
      });
    } finally {
      requestInFlight.current = false;
      setSending(null);
    }
  };

  const sendDetails = (event) => {
    event.preventDefault();
    const trimmedNote = note.trim();
    if (!trimmedNote) return;
    void sendRequest({ id: "details", type: "other", note: trimmedNote, summary: trimmedNote, confirmation: "Request sent." });
  };

  return (
    <section id="table-service" className="table-requests" aria-labelledby={headingId} tabIndex={-1}>
      <h2 id={headingId} className="table-requests__title">Request table service</h2>
      <div className="table-request-options">
        {QUICK_REQUESTS.filter((request) => request.id !== "bill" || canRequestBill).map((request) => (
          <button
            key={request.id}
            type="button"
            className={`table-request-option${request.id === "captain" ? " table-request-option--primary" : ""}`}
            disabled={sending !== null}
            aria-busy={sending === request.id}
            onClick={() => void sendRequest(request)}
          >
            {request.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="table-requests__details"
        aria-expanded={detailsOpen}
        disabled={sending !== null}
        onClick={() => setDetailsOpen(!detailsOpen)}
      >
        {detailsOpen ? "Hide request details" : "Make another request"}
      </button>
      {detailsOpen ? (
        <form className="table-action-form" onSubmit={sendDetails}>
          <label>
            What do you need?
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={120}
              placeholder="Napkins, extra plates…"
              disabled={sending !== null}
              required
            />
          </label>
          <button type="submit" className="table-action-form__submit" disabled={sending !== null || !note.trim()}>
            Send request
          </button>
        </form>
      ) : null}
      {sending ? <p role="status" className="table-requests__feedback">Sending…</p> : null}
      {feedback ? (
        <p
          role={feedback.isError ? "alert" : "status"}
          className={feedback.isError ? "table-requests__feedback table-requests__feedback--error" : "table-requests__feedback"}
        >
          {feedback.message}
        </p>
      ) : null}
      {requests.length > 0 ? (
        <ul className="table-requests__history" aria-label="Your table requests">
          {requests.map(({ id, label, status }) => (
            <li key={id}>
              <span className="table-requests__history-label">{label}</span>
              <strong className={status === "acked" ? "table-requests__completed" : ""}>
                {status === "acked" ? "Completed" : "Pending"}
              </strong>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default TableRequestActions;
