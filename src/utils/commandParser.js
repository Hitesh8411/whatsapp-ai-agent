/**
 * Resolves natural date expressions into Date objects.
 */
export class DateResolver {
  /**
   * Parse due date text to a valid Date object.
   * @param {string|null} dateText 
   * @returns {Date|null}
   */
  static resolve(dateText) {
    if (!dateText) return null;
    const text = dateText.toLowerCase().trim();
    const now = new Date();

    if (text === 'today') {
      const today = new Date();
      today.setHours(17, 0, 0, 0); // 5:00 PM today
      return today;
    }

    if (text === 'tomorrow') {
      const tomorrow = new Date();
      tomorrow.setDate(now.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0); // 9:00 AM tomorrow
      return tomorrow;
    }

    // Days of the week
    const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayIndex = daysOfWeek.indexOf(text);
    if (dayIndex !== -1) {
      const targetDate = new Date();
      const currentDay = now.getDay();
      let daysToAdd = dayIndex - currentDay;
      if (daysToAdd <= 0) {
        daysToAdd += 7; // target day in the upcoming week
      }
      targetDate.setDate(now.getDate() + daysToAdd);
      targetDate.setHours(17, 0, 0, 0); // Default to 5:00 PM
      return targetDate;
    }

    // Standalone date strings (e.g. "20 June" or "June 20")
    // If year is omitted, assume the current calendar year.
    let parseableText = dateText;
    if (!/\d{4}/.test(dateText)) {
      parseableText = `${dateText} ${now.getFullYear()}`;
    }

    const parsed = Date.parse(parseableText);
    if (!isNaN(parsed)) {
      const date = new Date(parsed);
      date.setHours(9, 0, 0, 0); // Default to 9:00 AM
      return date;
    }

    return null;
  }
}

export class CommandParser {
  /**
   * Checks if message is a command and parses its components.
   * @param {string} messageText 
   * @returns {Object|null} Parsed command details or null
   */
  static parse(messageText) {
    const text = messageText.trim();

    // Check if command is /todo
    if (text === '/todo') {
      return { type: 'TODO' };
    }

    // Check if command is /task
    if (text.startsWith('/task ')) {
      const rawPayload = text.slice(6).trim();

      // Extract optional due date defined after " by " keyword
      const byRegex = /\s+by\s+(.+)$/i;
      const match = rawPayload.match(byRegex);

      let description = rawPayload;
      let dueDateText = null;
      let dueDate = null;

      if (match) {
        dueDateText = match[1].trim();
        description = rawPayload.replace(byRegex, '').trim();
        dueDate = DateResolver.resolve(dueDateText);
      }

      return {
        type: 'TASK_CREATE',
        description,
        dueDateText,
        dueDate,
      };
    }

    return null;
  }
}
