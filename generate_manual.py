#!/usr/bin/env python3
"""Generate Bedriva User Manual PDF using ReportLab."""

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm, mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak,
    Table, TableStyle, HRFlowable, KeepTogether
)
from reportlab.platypus.flowables import Flowable
from reportlab.lib.colors import HexColor
import os

# ── Color Palette ──────────────────────────────────────────────────────────────
NAVY        = HexColor('#1B2A4A')
LIGHT_BLUE  = HexColor('#E8F0FE')
DARK_GRAY   = HexColor('#2D2D2D')
WHITE       = HexColor('#FFFFFF')
ROW_ALT     = HexColor('#F5F8FF')
MID_BLUE    = HexColor('#4A6FA5')
LIGHT_GRAY  = HexColor('#F0F0F0')
BORDER_GRAY = HexColor('#CCCCCC')

OUTPUT_PATH = r'C:\Users\USER\Documents\TopSecret\Bedriva\bedriva\Bedriva_User_Manual.pdf'

# ── Page geometry ──────────────────────────────────────────────────────────────
PAGE_W, PAGE_H = A4
MARGIN = 2.2 * cm

# ── Style helpers ──────────────────────────────────────────────────────────────

def make_styles():
    base = getSampleStyleSheet()

    styles = {}

    styles['body'] = ParagraphStyle(
        'body',
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=DARK_GRAY,
        spaceAfter=6,
    )

    styles['body_bold'] = ParagraphStyle(
        'body_bold',
        parent=styles['body'],
        fontName='Helvetica-Bold',
    )

    styles['section_header'] = ParagraphStyle(
        'section_header',
        fontName='Helvetica-Bold',
        fontSize=16,
        leading=20,
        textColor=WHITE,
        spaceBefore=0,
        spaceAfter=0,
        leftIndent=8,
    )

    styles['subsection_header'] = ParagraphStyle(
        'subsection_header',
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=NAVY,
        spaceBefore=14,
        spaceAfter=4,
    )

    styles['toc_title'] = ParagraphStyle(
        'toc_title',
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=NAVY,
        spaceAfter=16,
        alignment=TA_CENTER,
    )

    styles['toc_entry'] = ParagraphStyle(
        'toc_entry',
        fontName='Helvetica',
        fontSize=11,
        leading=18,
        textColor=DARK_GRAY,
        leftIndent=0,
    )

    styles['toc_sub'] = ParagraphStyle(
        'toc_sub',
        fontName='Helvetica',
        fontSize=10,
        leading=16,
        textColor=MID_BLUE,
        leftIndent=24,
    )

    styles['bullet'] = ParagraphStyle(
        'bullet',
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=DARK_GRAY,
        leftIndent=18,
        bulletIndent=6,
        spaceAfter=3,
    )

    styles['sub_bullet'] = ParagraphStyle(
        'sub_bullet',
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=DARK_GRAY,
        leftIndent=36,
        bulletIndent=24,
        spaceAfter=3,
    )

    styles['table_header'] = ParagraphStyle(
        'table_header',
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=13,
        textColor=WHITE,
        alignment=TA_CENTER,
    )

    styles['table_cell'] = ParagraphStyle(
        'table_cell',
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=DARK_GRAY,
    )

    styles['table_cell_bold'] = ParagraphStyle(
        'table_cell_bold',
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=13,
        textColor=DARK_GRAY,
    )

    styles['caption'] = ParagraphStyle(
        'caption',
        fontName='Helvetica-Oblique',
        fontSize=9,
        leading=12,
        textColor=MID_BLUE,
        spaceAfter=10,
        alignment=TA_CENTER,
    )

    return styles


# ── Custom Flowables ───────────────────────────────────────────────────────────

class SectionHeaderBand(Flowable):
    """A full-width navy band containing section title text."""
    def __init__(self, text, width):
        super().__init__()
        self.text = text
        self.band_width = width
        self.height = 32

    def wrap(self, availW, availH):
        return self.band_width, self.height

    def draw(self):
        c = self.canv
        c.setFillColor(NAVY)
        c.rect(0, 0, self.band_width, self.height, fill=1, stroke=0)
        c.setFillColor(WHITE)
        c.setFont('Helvetica-Bold', 14)
        c.drawString(10, 10, self.text)


class CoverPage(Flowable):
    """Placeholder flowable - actual cover is drawn in the onFirstPage callback."""
    def __init__(self):
        super().__init__()

    def wrap(self, availW, availH):
        # Take up a tiny space; real drawing is done via the page callback
        return 0, 0

    def draw(self):
        pass


# ── Footer / Header callbacks ──────────────────────────────────────────────────

def draw_cover(canvas, doc):
    """Draw the cover page on page 1."""
    canvas.saveState()
    w, h = PAGE_W, PAGE_H

    # Full navy background
    canvas.setFillColor(NAVY)
    canvas.rect(0, 0, w, h, fill=1, stroke=0)

    # White decorative stripe at top
    canvas.setFillColor(WHITE)
    canvas.rect(0, h - 10, w, 10, fill=1, stroke=0)

    # Light blue mid band
    canvas.setFillColor(LIGHT_BLUE)
    canvas.rect(0, h * 0.38, w, h * 0.44, fill=1, stroke=0)

    # Navy overlay for main title area
    canvas.setFillColor(NAVY)
    canvas.rect(0, h * 0.42, w, h * 0.36, fill=1, stroke=0)

    # App title
    canvas.setFillColor(WHITE)
    canvas.setFont('Helvetica-Bold', 52)
    canvas.drawCentredString(w / 2, h * 0.67, 'BEDRIVA')

    # Subtitle
    canvas.setFont('Helvetica', 22)
    canvas.setFillColor(LIGHT_BLUE)
    canvas.drawCentredString(w / 2, h * 0.60, 'User Manual')

    # Tagline
    canvas.setFont('Helvetica-Oblique', 14)
    canvas.setFillColor(WHITE)
    canvas.drawCentredString(w / 2, h * 0.54, '"Your trusted driver, on demand."')

    # Divider line
    canvas.setStrokeColor(LIGHT_BLUE)
    canvas.setLineWidth(1.5)
    canvas.line(MARGIN * 3, h * 0.50, w - MARGIN * 3, h * 0.50)

    # Version / date
    canvas.setFont('Helvetica', 13)
    canvas.setFillColor(LIGHT_BLUE)
    canvas.drawCentredString(w / 2, h * 0.46, 'Version 1.0  |  March 2026')

    # Sub-subtitle
    canvas.setFont('Helvetica', 12)
    canvas.setFillColor(WHITE)
    canvas.drawCentredString(w / 2, h * 0.43, 'Mobile Ride-Hailing Application')

    # Bottom light section
    canvas.setFillColor(LIGHT_BLUE)
    canvas.rect(0, 0, w, h * 0.22, fill=1, stroke=0)

    # Operating region
    canvas.setFont('Helvetica-Bold', 14)
    canvas.setFillColor(NAVY)
    canvas.drawCentredString(w / 2, h * 0.15, 'Operating Region: Kenya')

    canvas.setFont('Helvetica', 10)
    canvas.setFillColor(MID_BLUE)
    canvas.drawCentredString(w / 2, h * 0.10,
                             'Android APK (Testing)  |  Android App Bundle (Production)')

    # Bottom white stripe
    canvas.setFillColor(WHITE)
    canvas.rect(0, 0, w, 8, fill=1, stroke=0)

    canvas.restoreState()


def footer_canvas(canvas, doc):
    """Draw footer on every page except page 1 (cover)."""
    if doc.page == 1:
        draw_cover(canvas, doc)
        return
    canvas.saveState()
    canvas.setFont('Helvetica', 8)
    canvas.setFillColor(MID_BLUE)
    footer_text = f'Bedriva User Manual  |  Page {doc.page - 1}'
    canvas.drawCentredString(PAGE_W / 2, 1.2 * cm, footer_text)
    # thin line above footer
    canvas.setStrokeColor(LIGHT_BLUE)
    canvas.setLineWidth(0.5)
    canvas.line(MARGIN, 1.6 * cm, PAGE_W - MARGIN, 1.6 * cm)
    canvas.restoreState()


# ── Build helpers ──────────────────────────────────────────────────────────────

S = None  # will be set in main


def h(text):
    """Section header band."""
    return SectionHeaderBand(text, PAGE_W - 2 * MARGIN)


def sub(text):
    return Paragraph(text, S['subsection_header'])


def p(text):
    return Paragraph(text, S['body'])


def pb(text):
    return Paragraph(f'<b>{text}</b>', S['body'])


def sp(n=6):
    return Spacer(1, n)


def hr():
    return HRFlowable(width='100%', thickness=0.5, color=LIGHT_BLUE, spaceAfter=6, spaceBefore=2)


def bullet(text, sub=False):
    style = S['sub_bullet'] if sub else S['bullet']
    return Paragraph(f'<bullet>&bull;</bullet> {text}', style)


def make_table(headers, rows, col_widths=None):
    """Build a styled table."""
    body_w = PAGE_W - 2 * MARGIN

    header_cells = [Paragraph(h, S['table_header']) for h in headers]
    data = [header_cells]
    for i, row in enumerate(rows):
        cells = [Paragraph(str(cell), S['table_cell']) for cell in row]
        data.append(cells)

    if col_widths is None:
        n = len(headers)
        col_widths = [body_w / n] * n

    style = TableStyle([
        # Header row
        ('BACKGROUND', (0, 0), (-1, 0), NAVY),
        ('TEXTCOLOR',  (0, 0), (-1, 0), WHITE),
        ('FONTNAME',   (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE',   (0, 0), (-1, 0), 10),
        ('ALIGN',      (0, 0), (-1, 0), 'CENTER'),
        ('VALIGN',     (0, 0), (-1, -1), 'MIDDLE'),
        # Body rows
        ('FONTNAME',   (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE',   (0, 1), (-1, -1), 9),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER_GRAY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, ROW_ALT]),
    ])

    t = Table(data, colWidths=col_widths)
    t.setStyle(style)
    return t


# ── Content sections ───────────────────────────────────────────────────────────

def cover_section():
    # The cover is drawn entirely via the draw_cover canvas callback on page 1.
    # We just emit a PageBreak so the next page starts fresh.
    return [PageBreak()]


def toc_section():
    items = []
    items.append(Paragraph('Table of Contents', S['toc_title']))
    items.append(hr())
    items.append(sp(8))

    toc_entries = [
        ('1.  Introduction', None, [
            ('1.1', 'What is Bedriva?'),
            ('1.2', 'How It Works'),
            ('1.3', 'Supported Platforms'),
        ]),
        ('2.  Getting Started', None, [
            ('2.1', 'Installing the APK'),
            ('2.2', 'Demo Accounts'),
            ('2.3', 'Registering a New Account'),
        ]),
        ('3.  Customer Guide', None, [
            ('3.1', 'Logging In'),
            ('3.2', 'Home Screen Overview'),
            ('3.3', 'Booking a Driver'),
            ('3.4', 'Tracking Your Driver'),
            ('3.5', 'Payment'),
            ('3.6', 'Reviewing Your Driver'),
            ('3.7', 'Trip History'),
            ('3.8', 'Sharing Your Trip'),
            ('3.9', 'Updating Your Profile'),
            ('3.10', 'Reporting an Issue'),
        ]),
        ('4.  Driver Guide', None, [
            ('4.1', 'Logging In'),
            ('4.2', 'Driver Home Screen'),
            ('4.3', 'Accepting or Rejecting a Request'),
            ('4.4', 'Navigating to Pickup'),
            ('4.5', 'Starting and Completing the Trip'),
            ('4.6', 'Earnings and Payouts'),
            ('4.7', 'Updating Availability'),
            ('4.8', 'Reporting an Issue'),
        ]),
        ('5.  Admin Dashboard Guide', None, [
            ('5.1', 'Accessing the Dashboard'),
            ('5.2', 'Overview Tab'),
            ('5.3', 'Drivers Tab'),
            ('5.4', 'Trips Tab'),
            ('5.5', 'Users Tab'),
            ('5.6', 'Support Tab'),
            ('5.7', 'Payments Tab'),
            ('5.8', 'Alerts Tab'),
        ]),
        ('6.  Troubleshooting', None, []),
        ('7.  Glossary', None, []),
    ]

    for section_title, _, subs in toc_entries:
        items.append(Paragraph(f'<b>{section_title}</b>', S['toc_entry']))
        for num, sub_title in subs:
            items.append(Paragraph(f'{num}  {sub_title}', S['toc_sub']))
        items.append(sp(4))

    items.append(PageBreak())
    return items


def section_intro():
    items = []
    items.append(h('Section 1 - Introduction'))
    items.append(sp(10))

    items.append(sub('1.1  What is Bedriva?'))
    items.append(p(
        'Bedriva is a Kenya-based mobile ride-hailing application built on React Native and Expo. '
        'It connects customers who need a reliable driver with verified, on-demand hired drivers '
        'across supported service areas in Kenya. The application is available as an Android APK '
        'for offline/testing scenarios and as an Android App Bundle for production deployment.'
    ))
    items.append(sp(8))

    items.append(sub('1.2  How It Works'))
    items.append(p('Getting a ride with Bedriva is simple and takes just three steps:'))
    items.append(sp(4))

    steps = [
        ['Step', 'Action', 'Description'],
        ['1', 'Register', 'Create an account with your Kenyan phone number (+254...) and a secure 4-digit PIN.'],
        ['2', 'Book', 'Open the app, tap "Book a Driver", set your pickup and destination, and confirm your request.'],
        ['3', 'Ride', 'A verified driver accepts your request, arrives at your location, and takes you to your destination.'],
    ]
    body_w = PAGE_W - 2 * MARGIN
    items.append(make_table(steps[0], steps[1:], col_widths=[body_w*0.08, body_w*0.15, body_w*0.77]))
    items.append(sp(12))

    items.append(sub('1.3  Supported Platforms'))
    items.append(bullet('<b>Android APK</b> - For stakeholder testing and offline/local mode. Install directly onto any Android device.'))
    items.append(bullet('<b>Android App Bundle (AAB)</b> - Production build distributed through the Google Play Store.'))
    items.append(sp(6))
    items.append(p('<b>Operating Region:</b> Kenya'))
    items.append(p('<b>Support Contact:</b> support@bedriva.co.ke (placeholder)'))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_getting_started():
    items = []
    items.append(h('Section 2 - Getting Started'))
    items.append(sp(10))

    items.append(sub('2.1  Installing the APK'))
    items.append(p(
        'The Bedriva APK is the recommended way to evaluate the application in a testing or '
        'stakeholder demo environment. Follow the steps below to install it on an Android device:'
    ))
    items.append(bullet('On your Android device, open <b>Settings</b>.'))
    items.append(bullet('Navigate to <b>Security</b> (or <b>Privacy</b> on newer Android versions).'))
    items.append(bullet('Enable <b>"Install from unknown sources"</b> or <b>"Allow installation of apps from unknown sources"</b>.'))
    items.append(bullet('Transfer the <b>.apk</b> file to your device (via USB, email, or a file-sharing service).'))
    items.append(bullet('Open the <b>.apk</b> file using a file manager and tap <b>Install</b>.'))
    items.append(bullet('On first launch, the app automatically seeds <b>demo data</b> including pre-loaded driver and customer accounts.'))
    items.append(sp(10))

    items.append(sub('2.2  Demo Accounts'))
    items.append(p(
        'The following demo accounts are pre-loaded in the APK build for immediate testing. '
        'No registration is required to use these accounts.'
    ))
    items.append(sp(6))

    demo_headers = ['Role', 'Name', 'Phone Number', 'PIN']
    demo_rows = [
        ['Driver', 'Martin Njoroge',  '+254712345111', '1111'],
        ['Driver', 'Alice Kamau',     '+254712345222', '2222'],
        ['Driver', 'Peter Odhiambo', '+254712345333', '3333'],
        ['Customer', 'Demo Customer', '+254700000001', '1234'],
    ]
    body_w = PAGE_W - 2 * MARGIN
    items.append(make_table(demo_headers, demo_rows,
                            col_widths=[body_w*0.15, body_w*0.30, body_w*0.32, body_w*0.23]))
    items.append(sp(4))
    items.append(Paragraph(
        'Table 2.1 - Pre-loaded demo accounts for APK testing', S['caption']
    ))
    items.append(sp(10))

    items.append(sub('2.3  Registering a New Account'))
    items.append(p('To create a new user account on Bedriva, follow these steps:'))
    items.append(bullet('Launch the Bedriva app on your Android device.'))
    items.append(bullet('On the login screen, tap <b>"Create New Account"</b>.'))
    items.append(bullet('Fill in the registration form:'))
    items.append(bullet('Full Name', sub=True))
    items.append(bullet('Kenyan phone number in the format <b>+254XXXXXXXXX</b>', sub=True))
    items.append(bullet('Email address', sub=True))
    items.append(bullet('4-digit PIN (choose a secure PIN you will remember)', sub=True))
    items.append(bullet('Select your role: <b>Customer</b> or <b>Driver</b>.'))
    items.append(bullet('Tap <b>Register</b> to create your account.'))
    items.append(bullet('You will be directed to the home screen upon successful registration.'))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_customer():
    items = []
    items.append(h('Section 3 - Customer Guide'))
    items.append(sp(10))

    items.append(sub('3.1  Logging In'))
    items.append(bullet('Open the Bedriva app.'))
    items.append(bullet('On the login screen, select the <b>Customer</b> role.'))
    items.append(bullet('Enter your registered Kenyan phone number (+254...).'))
    items.append(bullet('Enter your 4-digit PIN.'))
    items.append(bullet('Tap <b>Sign In</b>.'))
    items.append(sp(10))

    items.append(sub('3.2  Home Screen Overview'))
    items.append(p('After logging in, you are taken to the Customer Home Screen, which includes:'))
    items.append(bullet('An interactive <b>map</b> displaying your current location and nearby verified drivers.'))
    items.append(bullet('A <b>bottom sheet panel</b> with the prominent <b>"Book a Driver"</b> button.'))
    items.append(bullet('A <b>menu icon</b> in the top corner for accessing Trip History, Profile, and Support.'))
    items.append(sp(10))

    items.append(sub('3.3  Booking a Driver'))
    items.append(bullet('From the Home Screen, tap <b>"Book a Driver"</b>.'))
    items.append(bullet('In the <b>Pickup Location</b> field, search for and select your current pickup address.'))
    items.append(bullet('In the <b>Destination</b> field, search for and select your drop-off location.'))
    items.append(bullet('Review the <b>trip preview</b> card which displays:'))
    items.append(bullet('Estimated distance (in km)', sub=True))
    items.append(bullet('Estimated trip duration', sub=True))
    items.append(bullet('Quoted fare in KES (Kenyan Shillings)', sub=True))
    items.append(bullet('Tap <b>"Confirm Request"</b> to submit your ride request.'))
    items.append(bullet('The app will search for available drivers and notify you once a driver accepts.'))
    items.append(sp(10))

    items.append(sub('3.4  Tracking Your Driver'))
    items.append(p('Once a driver accepts your request:'))
    items.append(bullet('The driver\'s location pin appears on the map in real time.'))
    items.append(bullet('A status bar updates you through the journey stages:'))
    items.append(bullet('<b>Accepted</b> - Driver has accepted and is on the way to you.', sub=True))
    items.append(bullet('<b>Driver Arriving</b> - Driver is near your pickup location.', sub=True))
    items.append(bullet('<b>Trip Started</b> - You are in the vehicle, heading to your destination.', sub=True))
    items.append(bullet('<b>Completed</b> - You have arrived at your destination.', sub=True))
    items.append(bullet('Driver details shown: <b>name</b>, <b>star rating</b>, and <b>vehicle information</b>.'))
    items.append(sp(10))

    items.append(sub('3.5  Payment'))
    items.append(p('Bedriva supports two payment methods:'))
    items.append(bullet('<b>M-Pesa:</b>'))
    items.append(bullet('When prompted, enter the Safaricom phone number registered for M-Pesa.', sub=True))
    items.append(bullet('A Lipa Na M-Pesa STK Push notification will appear on your phone.', sub=True))
    items.append(bullet('Enter your M-Pesa PIN on your phone to authorize the payment.', sub=True))
    items.append(bullet('<b>Cash:</b>'))
    items.append(bullet('Pay the driver directly with cash at the end of the trip.', sub=True))
    items.append(sp(10))

    items.append(sub('3.6  Reviewing Your Driver'))
    items.append(bullet('After the trip is marked <b>Completed</b>, a review prompt appears.'))
    items.append(bullet('Rate your driver from <b>1 to 5 stars</b>.'))
    items.append(bullet('Optionally, write a brief text review to share your experience.'))
    items.append(bullet('Tap <b>Submit</b> to send your review.'))
    items.append(sp(10))

    items.append(sub('3.7  Trip History'))
    items.append(bullet('Tap the menu icon on the Home Screen and select <b>Trip History</b>.'))
    items.append(bullet('A list of all past trips is displayed, showing:'))
    items.append(bullet('Date and time of trip', sub=True))
    items.append(bullet('Driver name', sub=True))
    items.append(bullet('Fare amount (KES)', sub=True))
    items.append(bullet('Trip status (Completed, Cancelled, etc.)', sub=True))
    items.append(sp(10))

    items.append(sub('3.8  Sharing Your Trip'))
    items.append(p('Bedriva includes a safety feature to share your trip with a trusted contact:'))
    items.append(bullet('During an active trip, tap <b>"Share Trip"</b> on the trip tracking screen.'))
    items.append(bullet('Enter your emergency contact\'s <b>name</b> and <b>phone number</b>.'))
    items.append(bullet('They receive trip details including driver info and live trip status for safety monitoring.'))
    items.append(sp(10))

    items.append(sub('3.9  Updating Your Profile'))
    items.append(bullet('Access your profile from the Home Screen menu.'))
    items.append(bullet('You can update: <b>Full name</b>, <b>email address</b>, and vehicle details (plate number, make/model, color) if applicable.'))
    items.append(bullet('Tap <b>Save</b> to apply changes.'))
    items.append(sp(10))

    items.append(sub('3.10  Reporting an Issue'))
    items.append(bullet('Tap <b>Support</b> from the Home Screen menu.'))
    items.append(bullet('Select an issue <b>category</b> (e.g., Driver Behaviour, Payment, App Bug).'))
    items.append(bullet('Select the <b>severity</b> level (Low, Medium, High, Critical).'))
    items.append(bullet('Describe the issue in the text field provided.'))
    items.append(bullet('Tap <b>Submit</b>. The support team will review and respond.'))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_driver():
    items = []
    items.append(h('Section 4 - Driver Guide'))
    items.append(sp(10))

    items.append(sub('4.1  Logging In'))
    items.append(bullet('Open the Bedriva app.'))
    items.append(bullet('On the login screen, select the <b>Driver</b> role.'))
    items.append(bullet('Enter your registered Kenyan phone number (+254...).'))
    items.append(bullet('Enter your 4-digit PIN.'))
    items.append(bullet('Tap <b>Sign In</b>.'))
    items.append(sp(10))

    items.append(sub('4.2  Driver Home Screen'))
    items.append(p('The Driver Home Screen provides your operational control panel:'))
    items.append(bullet('Your current <b>availability status</b> (Online / Offline) is shown prominently.'))
    items.append(bullet('<b>Incoming ride requests</b> appear as pop-up cards with full trip details.'))
    items.append(bullet('A map shows your current location when you are online.'))
    items.append(sp(10))

    items.append(sub('4.3  Accepting or Rejecting a Request'))
    items.append(p('When a customer requests a ride, you receive a request card showing:'))
    items.append(bullet('Customer name'))
    items.append(bullet('Pickup location'))
    items.append(bullet('Drop-off destination'))
    items.append(bullet('Quoted fare (KES)'))
    items.append(sp(4))
    items.append(bullet('Tap <b>"Accept"</b> to take the trip. The customer is notified immediately.'))
    items.append(bullet('Tap <b>"Reject"</b> to decline. The request will be offered to the next available driver.'))
    items.append(sp(10))

    items.append(sub('4.4  Navigating to Pickup'))
    items.append(bullet('After accepting, the map displays the optimal route to the customer\'s pickup location.'))
    items.append(bullet('Drive to the pickup point following the on-screen navigation.'))
    items.append(bullet('When you have reached the pickup location, tap <b>"I\'ve Arrived"</b>.'))
    items.append(bullet('The customer will be notified that you have arrived.'))
    items.append(sp(10))

    items.append(sub('4.5  Starting and Completing the Trip'))
    items.append(bullet('Once the customer is in your vehicle, tap <b>"Start Trip"</b>.'))
    items.append(bullet('The trip timer and tracking begin. Navigate to the destination.'))
    items.append(bullet('Upon arrival at the destination, tap <b>"Complete Trip"</b>.'))
    items.append(bullet('The fare is calculated and the payment flow is initiated.'))
    items.append(sp(10))

    items.append(sub('4.6  Earnings and Payouts'))
    items.append(p('Bedriva uses a transparent earnings model:'))
    items.append(bullet('The <b>platform fee</b> is <b>10%</b> of the trip fare.'))
    items.append(bullet('The driver receives <b>90%</b> of the quoted fare.'))
    items.append(bullet('Payout records and history are accessible in your Profile / Earnings section.'))
    items.append(bullet('Payout processing is handled by the admin and visible in the Admin Dashboard.'))
    items.append(sp(10))

    items.append(sub('4.7  Updating Availability'))
    items.append(bullet('Use the <b>availability toggle</b> on the Home Screen to go Online or Offline.'))
    items.append(bullet('When <b>Online</b>, you are visible to customers and will receive ride requests.'))
    items.append(bullet('When <b>Offline</b>, your location is not shared and no requests are sent.'))
    items.append(bullet('Your location is only shared while the app is active and you are marked Online.'))
    items.append(sp(10))

    items.append(sub('4.8  Reporting an Issue'))
    items.append(p('The issue reporting process for drivers is identical to customers:'))
    items.append(bullet('Tap <b>Support</b> from the menu.'))
    items.append(bullet('Select category and severity, describe the issue, and tap <b>Submit</b>.'))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_admin():
    items = []
    items.append(h('Section 5 - Admin Dashboard Guide'))
    items.append(sp(10))

    items.append(sub('5.1  Accessing the Dashboard'))
    items.append(bullet('Open a modern web browser on your computer or tablet.'))
    items.append(bullet('Navigate to the Vercel-hosted Admin Dashboard URL provided by your system administrator.'))
    items.append(bullet('On the login page, enter your admin <b>phone number</b> and <b>PIN</b>.'))
    items.append(bullet('Ensure the <b>role</b> is set to <b>Admin</b> before signing in.'))
    items.append(sp(10))

    items.append(sub('5.2  Overview Tab'))
    items.append(p('The Overview Tab is the dashboard landing page and provides a real-time snapshot of platform activity:'))
    items.append(sp(4))

    metric_headers = ['Metric Card', 'Description']
    metric_rows = [
        ['Total Customers',      'Total number of registered customer accounts.'],
        ['Total Drivers',        'Total number of registered driver accounts.'],
        ['Active Trips',         'Trips currently in progress across the platform.'],
        ['Completed Trips',      'Cumulative count of all successfully completed trips.'],
        ['Total Revenue (KES)',  'Total platform revenue earned from all completed trips.'],
        ['Pending Verifications','Driver accounts awaiting document review and verification.'],
        ['Open Reports',         'Unresolved support issue reports submitted by users.'],
        ['Pending Payouts',      'Driver payout requests awaiting processing.'],
    ]
    body_w = PAGE_W - 2 * MARGIN
    items.append(make_table(metric_headers, metric_rows,
                            col_widths=[body_w*0.38, body_w*0.62]))
    items.append(sp(4))
    items.append(Paragraph('Table 5.1 - Overview Tab metric cards', S['caption']))
    items.append(sp(6))
    items.append(bullet('A <b>Recent Activity Feed</b> below the metrics shows the latest platform events.'))
    items.append(bullet('The dashboard <b>auto-refreshes every 30 seconds</b> to display live data.'))
    items.append(sp(10))

    items.append(sub('5.3  Drivers Tab'))
    items.append(p('Manage all driver accounts and their verification status:'))
    items.append(bullet('View all registered drivers with their <b>verification status badge</b> (Verified / Pending / Documents Required).'))
    items.append(bullet('Use the filter buttons to show: <b>All</b> | <b>Verified</b> | <b>Pending Review</b> | <b>Documents Required</b>.'))
    items.append(bullet('Available actions per driver:'))
    items.append(bullet('<b>Approve</b> - Mark the driver as Verified, enabling them to receive ride requests.', sub=True))
    items.append(bullet('<b>Request Documents</b> - Send a request to the driver to submit required documents.', sub=True))
    items.append(bullet('<b>View Profile</b> - Open the full driver profile including personal details, ratings, and trip history.', sub=True))
    items.append(sp(10))

    items.append(sub('5.4  Trips Tab'))
    items.append(p('View and monitor all trips across the platform:'))
    items.append(bullet('The table shows: <b>Customer</b>, <b>Driver</b>, <b>Status</b>, <b>Fare Amount (KES)</b>, and <b>Date/Time</b>.'))
    items.append(bullet('Filter trips by status: <b>All</b> | <b>Pending</b> | <b>Active</b> | <b>Completed</b> | <b>Cancelled</b>.'))
    items.append(sp(10))

    items.append(sub('5.5  Users Tab'))
    items.append(p('The Users Tab is divided into two sub-tabs:'))
    items.append(bullet('<b>Customers</b> - Search and view customer account details and trip history.'))
    items.append(bullet('<b>Drivers</b> - Search and view full driver profiles including vehicle info and earnings.'))
    items.append(sp(10))

    items.append(sub('5.6  Support Tab'))
    items.append(p('Manage and resolve user-submitted issue reports:'))
    items.append(bullet('All reports are displayed, sorted by <b>severity</b> (Critical reports appear first).'))
    items.append(bullet('Admins can <b>mark reports as resolved</b> and add internal notes for tracking.'))
    items.append(sp(10))

    items.append(sub('5.7  Payments Tab'))
    items.append(p('The Payments Tab contains two tables:'))
    items.append(bullet('<b>Payments Table:</b> Shows all transactions with payment method, amount, status, and receipt reference.'))
    items.append(bullet('<b>Payouts Table:</b> Shows driver payout records with gross amount, platform fee (10%), driver payout amount, and payout status.'))
    items.append(bullet('Admins can trigger <b>manual payout processing</b> from this tab.'))
    items.append(sp(10))

    items.append(sub('5.8  Alerts Tab'))
    items.append(p('Monitor notification delivery across all channels:'))
    items.append(bullet('View notification delivery records showing per-channel status: <b>Email</b> | <b>Push Notification</b> | <b>SMS</b>.'))
    items.append(bullet('Identify and <b>retry failed notifications</b> directly from this tab.'))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_troubleshooting():
    items = []
    items.append(h('Section 6 - Troubleshooting'))
    items.append(sp(10))

    issues = [
        (
            '"Backend not connected" error',
            [
                'In APK / offline (LOCAL_MODE) builds, this message is <b>expected</b> and the app operates fully offline using seeded demo data.',
                'In a production environment, verify your internet connection and that the backend server is reachable.',
            ]
        ),
        (
            'Cannot log in',
            [
                'Ensure your phone number is entered in the correct format: <b>+254XXXXXXXXX</b> (10 digits after +254).',
                'Your PIN must be <b>exactly 4 digits</b>.',
                'For testing purposes, use one of the pre-loaded demo accounts listed in <b>Section 2.2</b>.',
            ]
        ),
        (
            'App shows no available drivers',
            [
                'Ensure your device location is within a supported service area in Kenya.',
                'Drivers must be online and have their availability set to Active.',
                'In the APK demo build, use the pre-loaded demo driver accounts to test driver availability.',
            ]
        ),
        (
            'M-Pesa payment not processing',
            [
                'Verify that the phone number entered for M-Pesa matches your registered <b>Safaricom</b> number.',
                'Check your phone for the <b>STK Push</b> (Lipa Na M-Pesa) notification and enter your M-Pesa PIN to authorize.',
                'Ensure you have sufficient M-Pesa balance to cover the fare.',
            ]
        ),
        (
            'Map tiles not loading / blank map',
            [
                'Map rendering requires an active <b>internet connection</b> for tile downloads.',
                'In the APK offline mode, map functionality may be limited due to the absence of a live internet connection.',
                'Check device Wi-Fi or mobile data connectivity and restart the app.',
            ]
        ),
    ]

    for title, solutions in issues:
        items.append(KeepTogether([
            Paragraph(f'<b>{title}</b>', ParagraphStyle(
                'issue_title',
                fontName='Helvetica-Bold',
                fontSize=11,
                leading=15,
                textColor=NAVY,
                spaceBefore=10,
                spaceAfter=4,
                backColor=LIGHT_BLUE,
                leftIndent=8,
                rightIndent=8,
                borderPad=6,
            )),
        ]))
        for sol in solutions:
            items.append(bullet(sol))
        items.append(sp(6))

    items.append(sp(10))
    items.append(PageBreak())
    return items


def section_glossary():
    items = []
    items.append(h('Section 7 - Glossary'))
    items.append(sp(10))

    glossary_headers = ['Term', 'Definition']
    glossary_rows = [
        ['APK',        'Android Package - the installable application file format for Android devices.'],
        ['EAS',        'Expo Application Services - Expo\'s cloud-based build and submission pipeline.'],
        ['KES',        'Kenyan Shilling - the official currency of Kenya, used for all fare calculations.'],
        ['LOCAL_MODE', 'A build-time flag that enables the app to run entirely offline using seeded local data.'],
        ['M-Pesa',     'A mobile money transfer and payment service operated by Safaricom in Kenya.'],
        ['PIN',        'Personal Identification Number - a 4-digit numeric code used for secure app login.'],
        ['STK Push',   'SIM Toolkit Push - a prompt sent directly to your phone to authorize an M-Pesa payment.'],
    ]
    body_w = PAGE_W - 2 * MARGIN
    items.append(make_table(glossary_headers, glossary_rows,
                            col_widths=[body_w*0.22, body_w*0.78]))
    items.append(sp(4))
    items.append(Paragraph('Table 7.1 - Glossary of terms used in this manual', S['caption']))

    items.append(sp(20))
    items.append(HRFlowable(width='100%', thickness=1, color=NAVY, spaceAfter=10))
    items.append(Paragraph(
        'End of Bedriva User Manual  |  Version 1.0  |  March 2026',
        ParagraphStyle(
            'end_note',
            fontName='Helvetica-Oblique',
            fontSize=10,
            leading=14,
            textColor=MID_BLUE,
            alignment=TA_CENTER,
        )
    ))
    items.append(Paragraph(
        'For support inquiries, contact support@bedriva.co.ke',
        ParagraphStyle(
            'support_note',
            fontName='Helvetica',
            fontSize=9,
            leading=13,
            textColor=DARK_GRAY,
            alignment=TA_CENTER,
            spaceAfter=20,
        )
    ))
    return items


# ── Main ───────────────────────────────────────────────────────────────────────

def main():
    global S
    S = make_styles()

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)

    doc = SimpleDocTemplate(
        OUTPUT_PATH,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=MARGIN,
        bottomMargin=MARGIN + 0.8 * cm,
        title='Bedriva User Manual',
        author='Bedriva',
        subject='Mobile Ride-Hailing Application - User Manual v1.0',
    )

    story = []
    story += cover_section()
    story += toc_section()
    story += section_intro()
    story += section_getting_started()
    story += section_customer()
    story += section_driver()
    story += section_admin()
    story += section_troubleshooting()
    story += section_glossary()

    doc.build(story, onFirstPage=footer_canvas, onLaterPages=footer_canvas)
    print(f'PDF generated successfully: {OUTPUT_PATH}')


if __name__ == '__main__':
    main()
