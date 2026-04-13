"""
Quick SMTP test — run this from the project root to verify Gmail credentials.
Usage: python test_email.py your@email.com
"""
import sys, smtplib, os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), 'neuralhire', '.env'))

USERNAME = os.getenv('MAIL_USERNAME', '')
PASSWORD = os.getenv('MAIL_PASSWORD', '').replace(' ', '')   # strip spaces from App Password
SERVER   = os.getenv('MAIL_SERVER', 'smtp.gmail.com')
PORT     = int(os.getenv('MAIL_PORT', '587'))
TO       = sys.argv[1] if len(sys.argv) > 1 else USERNAME

print(f"Testing SMTP: {USERNAME} → {TO}")
print(f"Server: {SERVER}:{PORT}")
print(f"Password (cleaned, masked): {PASSWORD[:4]}...{PASSWORD[-4:]} ({len(PASSWORD)} chars)")

if len(PASSWORD) != 16:
    print(f"WARNING: App Password should be exactly 16 chars, got {len(PASSWORD)}")

try:
    msg = MIMEMultipart('alternative')
    msg['Subject'] = 'NeuralHire SMTP Test'
    msg['From'] = USERNAME
    msg['To'] = TO
    msg.attach(MIMEText('<p>SMTP is working! ✓</p>', 'html'))

    with smtplib.SMTP(SERVER, PORT) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(USERNAME, PASSWORD)
        server.sendmail(USERNAME, [TO], msg.as_string())

    print(f"✓ Email sent successfully to {TO}")
except Exception as e:
    print(f"✗ SMTP failed: {type(e).__name__}: {e}")
    print("\nCommon causes:")
    print("  - App Password has spaces (they're stripped here, but check length above)")
    print("  - 2FA not enabled on Google account")  
    print("  - App Password created for wrong Google account")
    print("  - Gmail account requires 'Less secure app access' (not needed with App Password)")
