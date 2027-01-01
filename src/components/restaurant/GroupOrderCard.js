import React, { useId, useRef, useState } from "react";

const GroupOrderCard = ({ seatingStep, guest, session, onInvite }) => {
  const headingId = useId();
  const formId = useId();
  const inviteButton = useRef(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const isSeated = seatingStep === "seated" && Boolean(guest);
  const isHost = isSeated && guest.role === "host";
  const joinedGuests = (session?.guests ?? []).filter(({ role }) => role === "guest");
  const pendingInvites = (session?.invites ?? []).filter(({ status }) => status === "pending");
  const hostName = session?.hostName || "the table host";
  const hasGroup = joinedGuests.length > 0 || pendingInvites.length > 0;

  const sendInvite = async (event) => {
    event.preventDefault();
    const recipient = email.trim();
    if (sending || !recipient) return;

    setSending(true);
    setFeedback(null);
    try {
      await onInvite(recipient);
      setFeedback({ message: `Invite sent to ${recipient}.` });
      setEmail("");
      setInviteOpen(false);
      inviteButton.current?.focus();
    } catch (error) {
      const message = error.response?.data?.message;
      setFeedback({
        error: true,
        message: typeof message === "string" && message ? message : "Could not send the invite. Try again.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="group-order-card" aria-labelledby={headingId}>
      <div className="group-order-card__header">
        <div>
          <h2 id={headingId}>Order together</h2>
          <p>
            {isHost && "Invite guests by email. They can add dishes from their phones to your shared bill."}
            {isSeated && !isHost && `Add dishes from your phone. ${hostName} manages the shared bill.`}
            {!isSeated && "Everyone can add dishes from their own phone to one shared bill."}
          </p>
        </div>
        {isHost ? (
          <button
            ref={inviteButton}
            type="button"
            className="group-order-card__button"
            aria-expanded={inviteOpen}
            aria-controls={formId}
            onClick={() => setInviteOpen(!inviteOpen)}
          >
            {inviteOpen ? "Close invite form" : hasGroup ? "Invite another guest" : "Invite guests"}
          </button>
        ) : null}
      </div>

      {!isSeated ? (
        <p className="group-order-card__note">
          {seatingStep === "occupied"
            ? "Ask your table host for an email invite to join."
            : "After seating is confirmed, the host can invite guests by email."}
        </p>
      ) : (
        <p className="group-order-card__note">
          Ordering as <strong>{guest.name}</strong>{isHost ? " · table host" : ""}
        </p>
      )}

      {isHost ? (
        <div id={formId} hidden={!inviteOpen}>
          {inviteOpen ? (
            <form className="table-action-form group-order-card__form" onSubmit={sendInvite}>
              <p>Guests open the link in their email to join your table.</p>
              <div className="group-order-card__fields">
                <label>
                  Guest’s email address
                  <input
                    type="email"
                    name="guestEmail"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    autoFocus
                    required
                  />
                </label>
                <button type="submit" className="group-order-card__button" disabled={sending}>
                  {sending ? "Sending…" : "Send invite"}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}

      {feedback ? (
        <p className={`group-order-card__feedback${feedback.error ? " group-order-card__feedback--error" : ""}`} role={feedback.error ? "alert" : "status"}>
          {feedback.message}
        </p>
      ) : null}

      {isSeated && joinedGuests.length > 0 ? (
        <p className="group-order-card__note"><strong>Joined</strong> · {joinedGuests.map(({ name, email: guestEmail }) => name || guestEmail).join(", ")}</p>
      ) : null}
      {isHost && pendingInvites.length > 0 ? (
        <p className="group-order-card__note"><strong>Invites pending</strong> · {pendingInvites.map(({ email: guestEmail }) => guestEmail).join(", ")}</p>
      ) : null}
    </section>
  );
};

export default GroupOrderCard;
