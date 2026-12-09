import React, { createContext, useState, useContext, useEffect } from 'react';

const LanguageContext = createContext();

export const translations = {
    en: {
        // General
        logout: 'Logout',
        yes: 'Yes',
        no: 'No',
        capture: 'Capture',
        access_portal: 'Access Portal',
        welcome_back: 'Welcome Back',
        sign_in_desc: 'Enter credentials to authorize session.',
        identity_access: 'Identity Access',
        security_shield: 'Security Shield',
        secure_login: 'SECURE LOGIN',
        management: 'MANAGEMENT',
        staff_portal: 'STAFF PORTAL',
        username_mobile: 'Username or Mobile',
        password_placeholder: '••••••••',
        current_profile: 'Current Profile',

        // Dashboard/Status
        noVehicle: 'No Vehicle Active',
        startDutyMessage: 'Please start your duty to select a vehicle.',
        assignedVehicle: 'YOUR ASSIGNED VEHICLE',
        punchIn: 'START DUTY',
        punchOut: 'END DUTY',
        dutyCompleted: 'Duty Completed',
        offDutyMessage: 'Your reports are submitted. You are now off-duty.',
        startNewDuty: 'Start New Duty',
        waitingAdmin: 'Waiting for Admin',
        reviewMessage: 'Your request is under review. Please wait.',
        total_drivers: 'Total Drivers',
        fleet_size: 'Fleet Size',
        concluded_duty: 'Concluded Duty',
        today: 'Today Duty',
        today_duty: 'Today Duty',
        upcomingRides: 'Upcoming Rides',
        myAssignedRides: 'My Assigned Rides',
        dutySlips: 'Duty Slip',
        openRide: 'Open Ride',
        closeRide: 'Close & Sign',
        viewDutySlip: 'View Slip',
        openingKm: 'Opening KM',
        closingKm: 'Closing KM',
        totalKmDriven: 'Total KM',
        openingKmPhoto: 'Opening KM Photo',
        closingKmPhoto: 'Closing KM Photo',
        guestSignature: 'Guest Digital Signature',
        signHerePrompt: 'Please ask Guest to sign cleanly inside the box below',
        clearSignature: 'Clear Sign',
        submitOpenRide: 'Open Ride & Save Start KM',
        submitCloseRide: 'Submit & Close Duty Slip',
        downloadDutySlipPdf: 'Download Slip PDF',
        noDutySlips: 'No duty slips found for this month',
        noUpcomingRides: 'No upcoming rides assigned yet',
        callGuest: 'Call Guest',
        dutyDetails: 'Duty Details',
        nextAssignedDuty: 'Next Assigned Duty',
        guestContact: 'Guest Contact',
        viewAllUpcoming: 'View All Rides',
        personnel_hub: 'Personnel Hub',
        approvals: 'Approvals',
        onDuty: 'You are On Duty',
        driveSafely: 'Drive safely! Close duty only after reaching parking.',
        submitReports: 'Submit Reports & End Duty',

        // Punch In/Out Form
        dutyPunchIn: 'Start Duty',
        dutyPunchOut: 'End Duty',
        start: 'START',
        end: 'END',
        currentKm: 'CURRENT KM METER READING',
        enterKm: 'Enter KM',
        selectVehicle: 'Select Assigned Vehicle',
        selectCar: '-- Select Available Car --',
        driverSelfie: '1. DRIVER SELFIE',
        takeSelfie: 'Take Selfie',
        kmPhoto: '2. KM PHOTO',
        takeKmPhoto: 'Take KM Photo',
        carSelfie: '3. CAR SELFIE',
        takeCarPhoto: 'Take Car Photo',

        // Expenditure
        expenditureDetails: 'EXPENDITURE & TRIP DETAILS',
        refillNo: 'REFILL NO.',
        meterKm: 'Meter KM',
        captureSlip: 'Capture Slip',
        fuelType: 'Fuel Type',
        petrol: 'Petrol',
        diesel: 'Diesel',
        cng: 'CNG',
        electric: 'Electric',
        addAnotherBill: 'Add Another Bill',
        parkingQuestion: '2. Did you pay for parking?',
        receipt: 'Receipt',
        addAnotherParking: 'Add Another Parking',
        outsideCityQuestion: '3. Did you go outside city?',
        sameDay: 'SAME DAY',
        nightStay: 'NIGHT STAY',

        // Maintenance
        maintenanceIssues: 'DRIVER Service (OPTIONAL)',
        carWash: 'Car Wash',
        wash: 'Car Wash',
        lightIssue: 'Light Issue',
        puncture: 'Puncture',
        mechanical: 'Mechanical',
        accident: 'Accident/Dent',
        tissue: 'Tissue Box',
        waterBottle: 'Water Bottle',
        water: 'Water Bottle',
        other: 'Other',
        otherRemarks: 'Other Issues/Remarks',
        explainOptional: 'Explain (Optional)',
        remarksAdmin: 'REMARKS FOR ADMIN',
        enterRemarks: 'Enter remarks',
        submitPunchIn: 'Submit Punch-In',
        submitPunchOut: 'Submit Punch-Out',

        // Modals
        modalTakeSelfie: 'Take Selfie',
        modalCaptureKm: 'Capture KM Meter',
        modalTakeCarSelfie: 'Take Car Selfie',
        modalFuelSlip: 'Refill Slip Photo',
        modalParkingSlip: 'Parking Slip Photo',
        modalOtherSlip: 'Expense Slip Photo',
        modalCapturePhoto: 'Capture Photo',

        // Messages
        mandatoryFields: 'KM, Selfie, KM Photo, and Car Selfie are mandatory',
        fuelValidation: 'All fuel entries must have amount, KM and slip photo',
        parkingValidation: 'All parking entries must have amount and receipt',
        punchInSuccess: 'Successfully Punched In!',
        punchOutSuccess: 'Successfully Punched Out!',
        requestSent: 'Request sent to Admin. Awaiting approval.',
        requestFailed: 'Failed to send request',
        cameraError: 'Could not access camera. Please ensure you have given permission or are using HTTPS.',
        logExpense: 'Log Expense',
        addFuelParking: 'Add Fuel/Parking Slip',
        logFuel: 'Log Fuel',
        logParking: 'Log Parking',
        driverSeva: 'Driver Service',
        expenseSubmitted: 'Expense submitted for approval',
        approvalStatus: 'Approval Status',
        type: 'Expense Type',
        submit: 'Submit Log',
        processing: 'Processing...',
        noExpensesYet: 'No expenses added yet',

        // Ledger
        ledger: 'Salary & Duties',
        totalEarned: 'Total Earned',
        totalAdvance: 'Advance Taken',
        pendingAdvance: 'Advance Payment',
        netPayable: 'Net Payable',
        workingDays: 'Duties',
        downloadExcel: 'Download Report',
        downloadPDF: 'Download PDF Report',
        dutyHistory: 'Duty History',
        advanceHistory: 'Advance History',
        date: 'Date',
        vehicle: 'Vehicle',
        wage: 'Wage',
        bonus: 'Bonus',
        amount: 'Amount',
        quantity: 'Volume (L)',
        total: 'Total',
        specialPay: 'ADD. PAY (Special)',
        specialPayRemark: 'REMARK FOR SPECIAL PAY',
        specialPayoutHistory: 'SPECIAL PAYOUT (History)',
        volume_optional: 'Volume (L) - Optional',
        rate_per_l: 'Rate / L',
        charging_units: 'Units (kWh)',
        rate_per_kwh: 'Rate / kWh',
        payment_source: 'Payment By (Company or Guest)',
        office: '🏢 Company (Office)',
        guest: '👤 Guest / Client',
        optional: 'Optional',

        // Admin Sidebar
        dashboard: 'Dashboard',
        ai_chatboard: 'AI ChatBoard',
        live_feed: 'Live Feed',
        live_drs: 'Live DRS',
        log_book: 'Log Book',
        bookings_leads: 'Bookings & Leads',
        leads: 'Leads',
        bookings: 'Confirmed Bookings',
        drs: 'Live DRS',
        client_ledgers: 'Client Ledgers',
        travel_agents: 'Travel Agents',
        bank_book: 'Bank Book / Ledger',
        cash_book: 'Cash Book / Ledger',
        tax_invoices: 'Tax Invoices',
        drivers_services: 'Drivers Services',
        drivers: 'Drivers',
        freelancers: 'Freelancers',
        parking: 'Parking',
        buy_sell: 'Buy/Sell',
        outside_cars: 'Outside Cars',
        event_management: 'Event Management',
        vehicles_life: 'Vehicles Life',
        maintenance: 'Maintenance',
        car_logs: 'Car Logs',
        vehicles_mgt: 'Vehicles MGT',
        active_logs: 'Active Logs',
        monthly_payroll: 'Monthly Payroll',

        fleet_operations: 'Fleet Operations',
        car_utility: 'Car Utility',
        fuel: 'Fuel',
        staff_management: 'Staff Management',
        manage_admins: 'Manage Admins',
        automotive_excellence: 'Automotive Excellence',
        admin_panel: 'Admin Panel',
        language: 'Language',
        english: 'English',

        // Admin Dashboard
        fleet_control_center: 'Fleet Control Center',
        executive_dashboard: 'Executive Dashboard',
        total_driver_salary: 'TOTAL DRIVER SALARY',
        total_driver_advance: 'TOTAL DRIVER ADVANCE',
        fuel_monthly: 'FUEL (MONTHLY)',
        freelancers_monthly: 'FREELANCERS (MONTHLY)',
        outside_cars_monthly: 'OUTSIDE CARS (MONTHLY)',
        event_management_m: 'EVENT MANAGEMENT (M)',
        maintenance_monthly: 'MAINTENANCE (MONTHLY)',
        accident_cost_yearly: 'ACCIDENT COST (YEARLY)',
        parking_monthly: 'PARKING (MONTHLY)',
        fastag_recharge_monthly: 'FASTAG RECHARGE (MONTHLY)',
        driver_services_monthly: 'DRIVER SERVICES (MONTHLY)',

        fleet_size_label: 'FLEET SIZE',
        expiry_alerts: 'Expiry Alerts',
        overdue: 'Overdue',
        days_left_label: 'Left',
        today_label: 'Today',
        km_overdue: 'KM Overdue',
        km_due: 'KM Due',

        // Months
        month_1: 'January',
        month_2: 'February',
        month_3: 'March',
        month_4: 'April',
        month_5: 'May',
        month_6: 'June',
        month_7: 'July',
        month_8: 'August',
        month_9: 'September',
        month_10: 'October',
        month_11: 'November',
        month_12: 'December'
    }
};

export const LanguageProvider = ({ children }) => {
    const [language, setLanguageState] = useState('en');

    useEffect(() => {
        try {
            localStorage.setItem('language', 'en');
        } catch {
            // ignore storage errors
        }
    }, []);

    const setLanguage = () => {
        setLanguageState('en');
    };

    const t = (key) => {
        return translations.en?.[key] || key;
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);
