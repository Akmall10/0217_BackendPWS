// Kelas error terstruktur agar lapisan service dapat menentukan kode status HTTP
// tanpa bergantung langsung pada objek req/res milik Express.
class AppError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
    }
}

// Menangani galat dari service secara seragam di controller.
function handleControllerError(res, err, logLabel) {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
            data: null
        });
    }
    console.error(`${logLabel}:`, err);
    return res.status(500).json({
        success: false,
        message: 'Internal server error',
        data: null
    });
}

module.exports = { AppError, handleControllerError };
