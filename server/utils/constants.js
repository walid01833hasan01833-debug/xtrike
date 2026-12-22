const CATEGORIES = ['Cricket', 'Football', 'Esports', 'Others'];

const DISTRICTS = [
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria', 'Chandpur', 'Chattogram',
  'Chuadanga', "Cox's Bazar", 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni', 'Gaibandha', 'Gazipur',
  'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokathi', 'Jhenaidah', 'Joypurhat', 'Khagrachhari',
  'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura',
  'Manikganj', 'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
  'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh', 'Patuakhali',
  'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur',
  'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon',
];

const PROFILE_STATUS = ['Pending', 'Approved', 'Rejected'];
const HIRE_STATUS = ['Pending Admin', 'Sent to Player', 'Accepted', 'Declined', 'Completed', 'Cancelled'];
const TOURNAMENT_STATUS = ['Pending', 'Approved', 'Live', 'Completed', 'Rejected'];
const REGISTRATION_STATUS = ['Pending', 'Accepted', 'Rejected'];
const AVAILABILITY = ['Available', 'Busy', 'Unavailable'];
const FORMATS = ['Knockout', 'League', 'Group + Knockout', 'Round Robin', 'Battle Royale', 'Single Match', 'Other'];

module.exports = {
  CATEGORIES, DISTRICTS, PROFILE_STATUS, HIRE_STATUS, TOURNAMENT_STATUS, REGISTRATION_STATUS, AVAILABILITY, FORMATS,
};
