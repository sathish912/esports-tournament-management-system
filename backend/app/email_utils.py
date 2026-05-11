import smtplib
from email.message import EmailMessage
import os

# Update these with actual credentials before using in production
SENDER_EMAIL = os.getenv("SMTP_EMAIL", "sathishkupps@gmail.com")
SENDER_PASSWORD = os.getenv("SMTP_PASSWORD", "vuzb nwxs dxgg ccnz")

def send_winner_email(winner_email: str, winner_name: str, tournament_name: str):
    if not SENDER_EMAIL or SENDER_EMAIL == "your.email@gmail.com":
        print(f"Email credentials not configured. Skipping email dispatch to {winner_email}.")
        # For development purposes, just print out the email content
        print(f"--- FAKE EMAIL ---\nTo: {winner_email}\nSubject: Victory in {tournament_name}!\nCongratualtions {winner_name}!...")
        return

    msg = EmailMessage()
    msg.set_content(
        f"Congratulations {winner_name}!\n\n"
        f"You have been officially declared the WINNER of the match in {tournament_name}!\n\n"
        "Keep up the great work and best of luck in your future matches.\n\n"
        "Best regards,\n"
        "ETMS Administration Team"
    )
    msg["Subject"] = f"Victory in {tournament_name}!"
    msg["From"] = SENDER_EMAIL
    msg["To"] = winner_email

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as smtp:
            smtp.login(SENDER_EMAIL, SENDER_PASSWORD)
            smtp.send_message(msg)
            print(f"Winner email successfully sent to {winner_email}")
    except Exception as e:
        print(f"Failed to send winner email to {winner_email}: {e}")
