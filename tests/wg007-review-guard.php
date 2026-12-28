<?php
// Only loaded by the loopback review router, never bundled.
function wg007_review_contact(array $input): bool {
 return ($input['name']??'')==='Test Consument'&&($input['phone']??'')==='+31000000000'
  &&in_array($input['email']??'',['','demo@example.test'],true);
}
