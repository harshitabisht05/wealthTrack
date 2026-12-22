const nodemailer = require("nodemailer");

const sendPasswordResetOtp = async (to, otp) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
        throw new Error("Email delivery is not configured");
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });

    await transporter.sendMail({
        from: SMTP_FROM,
        to,
        subject: "Your WealthTrack password reset code",
        text: `Your password reset code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`,
    });
};

module.exports = { sendPasswordResetOtp };
