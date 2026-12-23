const jwt = require('jsonwebtoken');
const { AppError, handleControllerError } = require('../../src/utils/AppError');
const { todayWIB, addDaysFromTodayWIB, adminReadOnly } = require('../../src/utils/helpers');
const { authenticateToken, requireAdmin } = require('../../src/middleware/auth');

function createMockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

describe('Unit Test utilitas dan middleware', () => {
    test('handleControllerError mengembalikan status dari AppError', () => {
        const res = createMockRes();
        handleControllerError(res, new AppError(409, 'Duplikat'), 'Test label');
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Duplikat', data: null });
    });

    test('handleControllerError mengembalikan 500 untuk galat tak terduga', () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const res = createMockRes();
        handleControllerError(res, new Error('DB down'), 'Test error');
        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Internal server error', data: null });
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });

    test('helper tanggal WIB dan adminReadOnly bekerja sesuai ekspektasi', () => {
        expect(todayWIB()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(addDaysFromTodayWIB(5) > todayWIB()).toBe(true);

        const res = createMockRes();
        adminReadOnly(res);
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            message: 'Admin hanya dapat melihat data ini',
            data: null
        });
    });

    test('authenticateToken menolak tanpa header Authorization (401)', () => {
        const req = { headers: {} };
        const res = createMockRes();
        const next = jest.fn();

        authenticateToken(req, res, next);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    test('authenticateToken dan requireAdmin memverifikasi peran JWT', () => {
        process.env.JWT_SECRET = 'middleware-unit-secret';
        const userToken = jwt.sign({ userId: 2, email: 'u@test.com', role: 'user' }, process.env.JWT_SECRET);
        const adminToken = jwt.sign({ userId: 1, email: 'a@test.com', role: 'admin' }, process.env.JWT_SECRET);

        const resUser = createMockRes();
        const nextUser = jest.fn();
        requireAdmin({ headers: { authorization: `Bearer ${userToken}` } }, resUser, nextUser);
        expect(resUser.status).toHaveBeenCalledWith(403);
        expect(nextUser).not.toHaveBeenCalled();

        const reqAdmin = { headers: { authorization: `Bearer ${adminToken}` } };
        const resAdmin = createMockRes();
        const nextAdmin = jest.fn();
        requireAdmin(reqAdmin, resAdmin, nextAdmin);
        expect(nextAdmin).toHaveBeenCalledTimes(1);
        expect(reqAdmin.user.role).toBe('admin');
    });
});
