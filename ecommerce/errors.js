// Custom error classes so controllers can choose the right HTTP status
// based on the type of error, without knowing PostgreSQL error codes.

module.exports.RAISE_EXCEPTION = class RAISE_EXCEPTION extends Error { };
module.exports.UNIQUE_VIOLATION_ERROR = class UNIQUE_VIOLATION_ERROR extends Error { };
module.exports.INVALID_INPUT_ERROR = class INVALID_INPUT_ERROR extends Error { };
module.exports.EMPTY_RESULT_ERROR = class EMPTY_RESULT_ERROR extends Error { };

// See more: https://www.postgresql.org/docs/current/errcodes-appendix.html
module.exports.SQL_ERROR_CODE = {
    UNIQUE_VIOLATION: '23505',
    INVALID_TEXT_REPRESENTATION: '22P02', // e.g. 'abc' passed where an INT is expected
    RAISE_EXCEPTION: 'P0001',             // RAISE EXCEPTION inside our procedures
};