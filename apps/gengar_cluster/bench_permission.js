'use strict';
// Deliberately disabled in all packaged builds. The host bench injects a
// test-only permit with its temporary Unix socket. Not a security boundary.
module.exports=()=>false;
