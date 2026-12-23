const reminderService = require("../services/reminder.service");
const mailService = require("../services/mail.service");

async function due(req, res, next) {
  try {
    const reminders = await reminderService.getDueRemindersForUser(
      req.user.id,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json({ reminders });
  } catch (err) {
    return next(err);
  }
}

async function testEmail(req, res, next) {
  try {
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5174";
    const result = await mailService.sendMail({
      to: req.user.email,
      subject: "Test reminder from Student Planner",
      text: [
        `Hi ${req.user.name},`,
        ``,
        `Your email reminders are working!`,
        `Open planner: ${clientUrl}/planner`,
      ].join("\n"),
    });
    return res.status(200).json({
      message: result.dryRun
        ? "SMTP not configured — test email printed to server console (DRY RUN)."
        : `Test email sent to ${req.user.email}.`,
      dryRun: result.dryRun,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  due,
  testEmail,
};
