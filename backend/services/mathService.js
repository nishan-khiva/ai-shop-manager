const parseExpression = (expression) => {
    const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/]/g) || [];

    if (tokens.join("") !== expression.replace(/\s+/g, "")) {
        return null;
    }

    let index = 0;

    const parsePrimary = () => {
        const token = tokens[index];

        if (token === "+" || token === "-") {
            index += 1;
            const value = parsePrimary();
            return token === "-" ? -value : value;
        }

        if (token === "(") {
            index += 1;
            const value = parseSum();
            if (tokens[index] !== ")") throw new Error("Invalid expression");
            index += 1;
            return value;
        }

        if (!token || !/^\d+(?:\.\d+)?$/.test(token)) {
            throw new Error("Invalid expression");
        }

        index += 1;
        return Number(token);
    };

    const parseProduct = () => {
        let value = parsePrimary();

        while (tokens[index] === "*" || tokens[index] === "/") {
            const operator = tokens[index];
            index += 1;
            const right = parsePrimary();
            if (operator === "/" && right === 0) throw new Error("Division by zero");
            value = operator === "*" ? value * right : value / right;
        }

        return value;
    };

    const parseSum = () => {
        let value = parseProduct();

        while (tokens[index] === "+" || tokens[index] === "-") {
            const operator = tokens[index];
            index += 1;
            const right = parseProduct();
            value = operator === "+" ? value + right : value - right;
        }

        return value;
    };

    try {
        const value = parseSum();
        return index === tokens.length && Number.isFinite(value) ? value : null;
    } catch (error) {
        if (error.message === "Division by zero") {
            return { error: "division-by-zero" };
        }
        return null;
    }
};

export const calculateMessage = (message) => {
    const trimmedMessage = message.trim().replace(/[=?]+\s*$/, "");
    const hasMathCue =
        /\b(?:calculate|compute|solve|what is|what's|how much is|plus|minus|times|add|subtract|multiply|divide|multiplied by|divided by|percent(?:age)? of|kitna hota hai|jod|guna|bhag)\b/i.test(message);
    const expressionOnly = /^[\d\s.+\-*/()]+[+\-*/][\d\s.+\-*/()]*$/.test(trimmedMessage);

    if (!hasMathCue && !expressionOnly) {
        return null;
    }

    let expression = message
        .trim()
        .toLowerCase()
        .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent(?:age)?)\s+of\s+(\d+(?:\.\d+)?)/g, "($1 / 100 * $2)")
        .replace(/^add\s+(\d+(?:\.\d+)?)\s+and\s+(\d+(?:\.\d+)?)\??$/, "$1 + $2")
        .replace(/^subtract\s+(\d+(?:\.\d+)?)\s+from\s+(\d+(?:\.\d+)?)\??$/, "$2 - $1")
        .replace(/^multiply\s+(\d+(?:\.\d+)?)\s+by\s+(\d+(?:\.\d+)?)\??$/, "$1 * $2")
        .replace(/^divide\s+(\d+(?:\.\d+)?)\s+by\s+(\d+(?:\.\d+)?)\??$/, "$1 / $2")
        .replace(/^(?:(?:please\s+)?(?:calculate|compute|solve)\s+|what(?:'s| is)\s+|how much is\s+)/, "")
        .replace(/\s*(?:kitna\s+hota\s+hai|kitne\s+hote\s+hain|kitna|kitne|hota|hai|hain|hoga)\s*$/g, "")
        .replace(/\s+plus\s+/g, " + ")
        .replace(/\s+and\s+/g, " + ")
        .replace(/\s+add\s+/g, " + ")
        .replace(/\s+minus\s+/g, " - ")
        .replace(/\s+subtract\s+/g, " - ")
        .replace(/\s+(?:times|multiply(?: by)?|multiplied by)\s+/g, " * ")
        .replace(/\s+(?:divide(?:d)? by)\s+/g, " / ")
        .replace(/[=?]+\s*$/, "")
        .trim();

    if (/\b(?:jod|guna|bhag)\b/.test(expression)) {
        expression = expression
            .replace(/\bjod(?:o)?\b/g, "+")
            .replace(/\bguna\b/g, "*")
            .replace(/\bbhag\b/g, "/");
    }

    const value = parseExpression(expression);
    if (value == null) return null;
    if (typeof value === "object") return value;
    return { value };
};
