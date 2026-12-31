const {test}=require('node:test');
const assert=require('node:assert/strict');
const {preview}=require('../modules/admin/shareholder-governance.js');
test('no recorded data does not create sanctions',()=>assert.deepEqual(preview({}),{confirmed:0,provisional:0,pending:0}));
test('unverified absence is provisional only',()=>assert.deepEqual(preview({absences:[{status:'unverified_absence',confirmed:false,basis_points:100,cap_bps:500}]}),{confirmed:0,provisional:100,pending:1}));
test('confirmed absences and unreversed manual sanctions cap without compounding',()=>assert.deepEqual(preview({absences:[{confirmed:true,basis_points:350,cap_bps:500}],sanctions:[{basis_points:300,cap_bps:500},{basis_points:900,cap_bps:1000,reversed:true}]}),{confirmed:500,provisional:500,pending:0}));
test('accepted or pending justification never penalized',()=>assert.deepEqual(preview({absences:[{status:'excused',basis_points:0},{status:'under_review',basis_points:0}]}),{confirmed:0,provisional:0,pending:0}));
